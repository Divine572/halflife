"""Birth-time pool discovery (replaces a historical backfill, which megafilter's index makes
survivorship-biased: see README "Data collection").

    uv run python -m pipeline.collect --backfill-hours 66      # one-off, at collection start
    uv run python -m pipeline.collect                          # one incremental pass
    uv run python -m pipeline.collect --loop --interval 900    # keep collecting

Each pass:
  1. pages megafilter (solana, newest first) down to the newest pool already seen minus an overlap;
     if the collector was down for long, sweeps 1-hour creation windows instead
  2. records every pool; registers tokens (birth = earliest known pool); samples tokens by a
     deterministic hash of the address
  3. for newly sampled tokens: confirms cohort membership (earliest pool after cohort start)
     and fetches Token Info (mint / freeze authority) as close to launch as possible
"""
from __future__ import annotations

import argparse
import hashlib
import json
import logging
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime

from . import config, db
from .cg_client import CoinGeckoClient, CoinGeckoError

log = logging.getLogger("halflife.collect")

LAUNCHPADS = json.loads((config.CONFIG_DIR / "launchpads.json").read_text())["dexes"]


def parse_ts(s: str) -> int:
    return int(datetime.fromisoformat(s.replace("Z", "+00:00")).timestamp())


def sample_u(address: str) -> float:
    return int.from_bytes(hashlib.sha256(address.encode()).digest()[:8], "big") / 2**64


def sample_rate(dex_id: str) -> float:
    return config.SAMPLE_RATES.get(dex_id, config.SAMPLE_RATE_DEFAULT)


def is_launchpad_dex(dex_id: str) -> bool:
    return LAUNCHPADS.get(dex_id, {}).get("kind") == "launchpad"


def _num(x):
    try:
        return float(x) if x is not None else None
    except (TypeError, ValueError):
        return None


def parse_pool(p: dict, included: dict[str, dict]) -> dict | None:
    """Flatten a megafilter/new_pools pool object. Returns None for quote/quote pools (e.g. SOL/USDC)."""
    a, rel = p["attributes"], p["relationships"]
    base = rel["base_token"]["data"]["id"].split("_", 1)[1]
    quote = rel["quote_token"]["data"]["id"].split("_", 1)[1]
    if base in config.QUOTE_MINTS and quote in config.QUOTE_MINTS:
        return None
    if base in config.QUOTE_MINTS:
        token, other = quote, base
    else:
        token, other = base, quote
    tok_meta = included.get(f"solana_{token}", {})
    tx_h1 = (a.get("transactions") or {}).get("h1") or {}
    return {
        "address": a["address"],
        "token_address": token,
        "other_token_address": other,
        "dex_id": rel["dex"]["data"]["id"],
        "name": a.get("name"),
        "pool_created_at": a["pool_created_at"],
        "created_ts": parse_ts(a["pool_created_at"]),
        "reserve_usd_at_discovery": _num(a.get("reserve_in_usd")),
        "fdv_usd_at_discovery": _num(a.get("fdv_usd")),
        "vol_h1_at_discovery": _num((a.get("volume_usd") or {}).get("h1")),
        "tx_h1_at_discovery": (tx_h1.get("buys") or 0) + (tx_h1.get("sells") or 0) if tx_h1 else None,
        "token_symbol": tok_meta.get("symbol"),
        "token_name": tok_meta.get("name"),
    }


class Collector:
    def __init__(self, cg: CoinGeckoClient, conn):
        self.cg, self.conn = cg, conn
        self.stats = dict(pages=0, pools_seen=0, pools_new=0, late_arrivals=0, tokens_new=0, info_fetched=0)
        self.prev_hwm = int(db.get_meta(conn, "hwm_created_ts", "0"))

    # ---- storage --------------------------------------------------------------
    def store_page(self, resp: dict, source: str = "megafilter") -> list[dict]:
        included = {i["id"]: i.get("attributes", {}) for i in resp.get("included", []) if i.get("type") == "token"}
        now = int(time.time())
        rows = [r for r in (parse_pool(p, included) for p in resp.get("data", [])) if r]
        for r in rows:
            cur = self.conn.execute(
                "INSERT OR IGNORE INTO pools VALUES (:address,:token_address,:other_token_address,:dex_id,:name,"
                ":pool_created_at,:created_ts,:now,:source,:reserve_usd_at_discovery,:fdv_usd_at_discovery,"
                ":vol_h1_at_discovery,:tx_h1_at_discovery)",
                {**r, "now": now, "source": source},
            )
            if cur.rowcount:
                self.stats["pools_new"] += 1
                if source == "megafilter" and self.prev_hwm and r["created_ts"] < self.prev_hwm:
                    self.stats["late_arrivals"] += 1
                self.upsert_token(r, now)
        self.stats["pools_seen"] += len(resp.get("data", []))
        if source == "megafilter" and rows:
            hwm = max(r["created_ts"] for r in rows)
            if hwm > int(db.get_meta(self.conn, "hwm_created_ts", "0")):
                db.set_meta(self.conn, "hwm_created_ts", hwm)
        self.conn.commit()
        return rows

    def upsert_token(self, r: dict, now: int) -> None:
        addr = r["token_address"]
        row = self.conn.execute("SELECT birth_ts FROM tokens WHERE address=?", (addr,)).fetchone()
        rate = sample_rate(r["dex_id"])
        u = sample_u(addr)
        if row is None:
            self.conn.execute(
                "INSERT INTO tokens (address, symbol, name, first_pool, first_dex_id, birth_ts, first_seen_at,"
                " sample_u, sample_rate, sampled, cohort_status) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
                (addr, r["token_symbol"], r["token_name"], r["address"], r["dex_id"], r["created_ts"], now,
                 u, rate, int(u < rate), "unverified"),
            )
            self.stats["tokens_new"] += 1
        elif r["created_ts"] < row["birth_ts"]:
            # An earlier pool for this token: it becomes the birth pool, and sampling follows its dex.
            self.conn.execute(
                "UPDATE tokens SET first_pool=?, first_dex_id=?, birth_ts=?, sample_rate=?, sampled=? WHERE address=?",
                (r["address"], r["dex_id"], r["created_ts"], rate, int(u < rate), addr),
            )

    # ---- discovery --------------------------------------------------------------
    def incremental(self, max_pages: int = 400) -> None:
        hwm = int(db.get_meta(self.conn, "hwm_created_ts", "0"))
        if not hwm:
            raise SystemExit("No collection state yet: run with --backfill-hours first.")
        gap_h = (time.time() - hwm) / 3600
        if gap_h > 1.5:
            log.warning("collector was behind by %.1fh: sweeping hour windows", gap_h)
            self.backfill(min(gap_h + 0.25, config.MAX_BACKFILL_HOURS), set_cohort=False)
            return
        stop_before = hwm - config.DISCOVERY_OVERLAP_S
        for page in range(1, max_pages + 1):
            resp = self.cg.megafilter(page=page, use_cache=False)
            self.stats["pages"] += 1
            rows = self.store_page(resp)
            if len(resp.get("data", [])) < 20 or (rows and min(r["created_ts"] for r in rows) < stop_before):
                return
        log.error("incremental pass hit max_pages=%d without reaching the previous high-water mark", max_pages)

    def backfill(self, hours: float, set_cohort: bool = True) -> None:
        """Sweep 1h creation windows from now back `hours`.

        An explicit backfill (set_cohort=True) is anchored: the anchor time and the oldest creation
        time swept so far are stored, so a restart resumes instead of starting over, and the cohort
        start is exactly anchor - hours. It is written when the sweep completes. A catch-up after
        downtime (set_cohort=False) never moves the cohort start."""
        hours = min(hours, config.MAX_BACKFILL_HOURS)
        now = time.time()
        if set_cohort:
            anchor = int(db.get_meta(self.conn, "backfill_anchor_ts", "0") or 0)
            if not anchor:
                anchor = int(now)
                db.set_meta(self.conn, "backfill_anchor_ts", anchor)
                db.set_meta(self.conn, "backfill_swept_to_ts", anchor)
                self.conn.commit()
            target = anchor - int(hours * 3600)
            swept_to = int(db.get_meta(self.conn, "backfill_swept_to_ts", str(anchor)))
            h = max(0.0, (now - swept_to) / 3600 - 0.02)  # resume just above the swept boundary
            end_h = (now - target) / 3600
            if h > 0:
                log.info("resuming backfill at %.1fh of %.1fh", h, end_h)
        else:
            h, end_h, target = 0.0, hours, None

        # Newest window first. Windows overlap slightly because the age filter is relative to request time.
        while h < end_h:
            hi = min(h + 1.0, end_h)
            self.sweep_window(h, hi + 0.02)
            if set_cohort:
                db.set_meta(self.conn, "backfill_swept_to_ts", int(time.time() - hi * 3600))
                self.conn.commit()
            log.info("backfill window %.0f-%.0fh done (pools_new=%d)", h, hi, self.stats["pools_new"])
            h = hi
        if set_cohort:
            db.set_meta(self.conn, "cohort_start_ts", target)
            db.set_meta(self.conn, "backfill_complete_ts", int(time.time()))
            self.conn.commit()
            log.info("cohort start set to %s", datetime.utcfromtimestamp(target).isoformat())

    def sweep_window(self, hmin: float, hmax: float, max_pages: int = 500) -> None:
        for page in range(1, max_pages + 1):
            resp = self.cg.megafilter(page=page, pool_created_hour_min=round(hmin, 3),
                                      pool_created_hour_max=round(hmax, 3), use_cache=False)
            self.stats["pages"] += 1
            self.store_page(resp)
            if len(resp.get("data", [])) < 20:
                return
        log.error("window %.2f-%.2fh exceeded %d pages; some pools may be missing", hmin, hmax, max_pages)

    # ---- follow-up for sampled tokens -------------------------------------------------
    def verify_and_fetch_info(self, workers: int = 6) -> None:
        cohort_start = int(db.get_meta(self.conn, "cohort_start_ts", "0"))
        todo = self.conn.execute(
            "SELECT address, first_dex_id, birth_ts FROM tokens WHERE sampled=1 AND info_fetched_at IS NULL"
            " AND cohort_status != 'pre_cohort' ORDER BY birth_ts DESC"
        ).fetchall()
        if not todo:
            return

        def work(t):
            addr, dex, birth = t["address"], t["first_dex_id"], t["birth_ts"]
            out = {"address": addr, "earliest": None, "pools": None, "info": None, "error": None}
            try:
                if not is_launchpad_dex(dex):
                    # A first-seen AMM pool may be a graduation of a token born before collection started.
                    resp = self.cg.token_pools(addr)
                    out["pools"] = resp
                    times = [parse_ts(p["attributes"]["pool_created_at"]) for p in resp.get("data", [])]
                    out["earliest"] = min(times + [birth])
                    if out["earliest"] < cohort_start:
                        return out
                out["info"] = self.cg.token_info(addr)
            except CoinGeckoError as e:
                out["error"] = f"{e.status}: {e.body[:200]}"
            return out

        with ThreadPoolExecutor(workers) as ex:
            for i, out in enumerate(ex.map(work, todo)):
                self.apply_followup(out, cohort_start)
                if i % 25 == 0:
                    self.conn.commit()
        self.conn.commit()

    def apply_followup(self, out: dict, cohort_start: int) -> None:
        addr, now = out["address"], int(time.time())
        if out["pools"]:
            self.store_page(out["pools"], source="token_pools")
        if out["earliest"] is not None and out["earliest"] < cohort_start:
            self.conn.execute("UPDATE tokens SET cohort_status='pre_cohort', birth_ts=MIN(birth_ts, ?) WHERE address=?",
                              (out["earliest"], addr))
            return
        if out["error"]:
            self.conn.execute("UPDATE tokens SET info_fetched_at=?, info_error=? WHERE address=?", (now, out["error"], addr))
            return
        a = (out["info"] or {}).get("data", {}).get("attributes", {})
        lp = a.get("launchpad_details") or {}
        self.conn.execute(
            "UPDATE tokens SET cohort_status='cohort', info_fetched_at=?, mint_authority=?, freeze_authority=?,"
            " is_honeypot=?, gt_score=?, launchpad_completed=?, info_json=?,"
            " symbol=COALESCE(symbol, ?), name=COALESCE(name, ?) WHERE address=?",
            (now, a.get("mint_authority"), a.get("freeze_authority"),
             None if a.get("is_honeypot") is None else str(a.get("is_honeypot")),
             _num(a.get("gt_score")), None if not lp else int(bool(lp.get("completed"))),
             json.dumps(a), a.get("symbol"), a.get("name"), addr),
        )
        self.stats["info_fetched"] += 1

    def log_run(self, started: int, mode: str, note: str = "") -> None:
        s = self.stats
        self.conn.execute(
            "INSERT INTO collector_runs VALUES (?,?,?,?,?,?,?,?,?,?,?)",
            (started, int(time.time()), mode, s["pages"], s["pools_seen"], s["pools_new"], s["late_arrivals"],
             s["tokens_new"], s["info_fetched"], self.cg.network_calls, note),
        )
        self.conn.commit()
        log.info("run done: %s | calls=%d", s, self.cg.network_calls)


def run_once(backfill_hours: float | None, skip_info: bool = False) -> None:
    started = int(time.time())
    conn = db.connect()
    with CoinGeckoClient(label="collect") as cg:
        c = Collector(cg, conn)
        note = ""
        try:
            if backfill_hours:
                c.backfill(backfill_hours)
            else:
                c.incremental()
            if not skip_info:
                c.verify_and_fetch_info()
        except Exception as e:  # keep a record of failed runs
            note = f"error: {e!r}"[:500]
            raise
        finally:
            c.log_run(started, "backfill" if backfill_hours else "incremental", note)
            conn.close()


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--backfill-hours", type=float)
    ap.add_argument("--ensure-backfill", type=float, metavar="HOURS",
                    help="backfill HOURS once, only if no backfill has completed yet (safe for service restarts)")
    ap.add_argument("--loop", action="store_true")
    ap.add_argument("--interval", type=int, default=900, help="seconds between passes in --loop mode")
    ap.add_argument("--skip-info", action="store_true")
    args = ap.parse_args()
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
    logging.getLogger("httpx").setLevel(logging.WARNING)

    if args.ensure_backfill and not args.backfill_hours:
        conn = db.connect()
        done = db.get_meta(conn, "backfill_complete_ts")
        conn.close()
        if not done:
            args.backfill_hours = args.ensure_backfill
        else:
            log.info("backfill already complete; skipping")
    if args.backfill_hours:
        run_once(args.backfill_hours, args.skip_info)
    if args.loop:
        while True:
            t0 = time.time()
            try:
                run_once(None, args.skip_info)
            except SystemExit:
                raise
            except Exception:
                log.exception("collector pass failed; retrying next interval")
            time.sleep(max(30, args.interval - (time.time() - t0)))
    elif not args.backfill_hours and not args.ensure_backfill:
        run_once(None, args.skip_info)


if __name__ == "__main__":
    main()
