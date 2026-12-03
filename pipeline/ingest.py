"""Follow-up ingest for sampled cohort tokens: daily OHLCV (lifecycle) and 15-minute OHLCV over the
birth UTC day (launch covariates), then lifecycle computation for every sensitivity threshold.

Launch covariates use only the birth UTC day. Day 0 can never start a death run, so everything
measured on day 0 is known before the earliest possible death: no lookahead.

    uv run python -m pipeline.ingest

Cohort token = sampled, born at/after cohort_start, and either first seen on a launchpad
bonding curve (a token's first pool by construction) or confirmed via token_pools.
Tokens already dead under the *lowest* sensitivity threshold are not re-fetched.
"""
from __future__ import annotations

import argparse
import logging
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta, timezone

from . import config, db
from .cg_client import CoinGeckoClient, CoinGeckoError
from .collect import is_launchpad_dex
from .config import LifecycleConfig
from .lifecycle import compute_lifecycle

log = logging.getLogger("halflife.ingest")

SCHEMA = """
CREATE TABLE IF NOT EXISTS pool_daily (
  pool TEXT, day TEXT, open REAL, high REAL, low REAL, close REAL, volume_usd REAL,
  PRIMARY KEY (pool, day)
);
CREATE TABLE IF NOT EXISTS pool_m15 (
  pool TEXT, ts INTEGER, open REAL, high REAL, low REAL, close REAL, volume_usd REAL,
  PRIMARY KEY (pool, ts)
);
CREATE TABLE IF NOT EXISTS fetch_state (
  pool TEXT, kind TEXT, fetched_through TEXT, error TEXT, fetched_at INTEGER,
  PRIMARY KEY (pool, kind)
);
CREATE TABLE IF NOT EXISTS lifecycles (
  token TEXT, death_volume_usd REAL, death_days INTEGER, obs_end TEXT,
  duration INTEGER, event INTEGER, death_date TEXT, observed_days INTEGER,
  PRIMARY KEY (token, death_volume_usd, death_days)
);
"""

COHORT_SQL = """
SELECT t.* FROM tokens t
WHERE t.sampled = 1 AND t.birth_ts >= ? AND t.cohort_status != 'pre_cohort'
"""


def last_complete_day(now: float | None = None) -> date:
    return (datetime.fromtimestamp(now or time.time(), tz=timezone.utc) - timedelta(days=1)).date()


def day_end_ts(d: date) -> int:
    return int(datetime(d.year, d.month, d.day, tzinfo=timezone.utc).timestamp()) + 86399


def cohort_tokens(conn) -> list:
    start = int(db.get_meta(conn, "cohort_start_ts", "0") or 0)
    rows = conn.execute(COHORT_SQL, (start,)).fetchall()
    return [r for r in rows if r["cohort_status"] == "cohort" or is_launchpad_dex(r["first_dex_id"])]


def dead_at_lowest_threshold(conn, token: str) -> bool:
    lo = min(config.SENSITIVITY_THRESHOLDS_USD)
    row = conn.execute(
        "SELECT event FROM lifecycles WHERE token=? AND death_volume_usd=? AND death_days=?",
        (token, lo, LifecycleConfig().death_days),
    ).fetchone()
    return bool(row and row["event"])


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--workers", type=int, default=6)
    ap.add_argument("--limit", type=int, help="only process this many tokens (testing)")
    args = ap.parse_args()
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
    logging.getLogger("httpx").setLevel(logging.WARNING)

    conn = db.connect()
    conn.executescript(SCHEMA)
    obs_end = last_complete_day()
    before = day_end_ts(obs_end)
    now = time.time()

    tokens = cohort_tokens(conn)
    if args.limit:
        tokens = tokens[: args.limit]
    log.info("cohort tokens: %d, obs_end=%s", len(tokens), obs_end)

    # ---- which pool fetches are needed ----
    daily_jobs, m15_jobs = [], []
    for t in tokens:
        if dead_at_lowest_threshold(conn, t["address"]):
            continue
        pools = conn.execute("SELECT address, created_ts FROM pools WHERE token_address=?", (t["address"],)).fetchall()
        for p in pools:
            st = conn.execute("SELECT fetched_through FROM fetch_state WHERE pool=? AND kind='daily'", (p["address"],)).fetchone()
            if not st or st["fetched_through"] < obs_end.isoformat():
                daily_jobs.append((p["address"], t["address"]))
            # 15-minute candles over the birth UTC day, for pools created that day, once the day is over
            bday_end = day_end_ts(datetime.fromtimestamp(t["birth_ts"], tz=timezone.utc).date())
            if p["created_ts"] <= bday_end < now:
                st = conn.execute("SELECT 1 FROM fetch_state WHERE pool=? AND kind='m15_birthday' AND fetched_through='done'", (p["address"],)).fetchone()
                if not st:
                    m15_jobs.append((p["address"], t["address"], bday_end))
    log.info("fetch jobs: %d daily, %d birth-day 15m", len(daily_jobs), len(m15_jobs))

    with CoinGeckoClient(label="ingest") as cg:

        def fetch_daily(job):
            pool, token = job
            try:
                r = cg.pool_ohlcv(pool, "day", limit=1000, before_timestamp=before, token=token)
                return job, r["data"]["attributes"]["ohlcv_list"], None
            except CoinGeckoError as e:
                return job, None, f"{e.status}"

        def fetch_m15(job):
            pool, token, until = job
            try:
                r = cg.pool_ohlcv(pool, "minute", aggregate=15, limit=100, before_timestamp=until, token=token)
                return job, r["data"]["attributes"]["ohlcv_list"], None
            except CoinGeckoError as e:
                return job, None, f"{e.status}"

        with ThreadPoolExecutor(args.workers) as ex:
            for i, (job, rows, err) in enumerate(ex.map(fetch_daily, daily_jobs)):
                pool = job[0]
                if rows is not None:
                    conn.executemany(
                        "INSERT OR REPLACE INTO pool_daily VALUES (?,?,?,?,?,?,?)",
                        [(pool, datetime.fromtimestamp(int(r[0]), tz=timezone.utc).date().isoformat(), *r[1:6]) for r in rows],
                    )
                conn.execute("INSERT OR REPLACE INTO fetch_state VALUES (?,?,?,?,?)",
                             (pool, "daily", obs_end.isoformat() if rows is not None else "", err, int(time.time())))
                if i % 25 == 0:
                    conn.commit()  # keep write locks short: the collector shares this database
                if i % 500 == 0:
                    log.info("daily %d/%d", i, len(daily_jobs))
            conn.commit()
            for i, (job, rows, err) in enumerate(ex.map(fetch_m15, m15_jobs)):
                if i % 25 == 0:
                    conn.commit()
                if i % 500 == 0:
                    log.info("birth-day 15m %d/%d", i, len(m15_jobs))
                pool = job[0]
                if rows is not None:
                    conn.executemany("INSERT OR REPLACE INTO pool_m15 VALUES (?,?,?,?,?,?,?)",
                                     [(pool, int(r[0]), *r[1:6]) for r in rows])
                conn.execute("INSERT OR REPLACE INTO fetch_state VALUES (?,?,?,?,?)",
                             (pool, "m15_birthday", "done" if rows is not None else "", err, int(time.time())))
            conn.commit()

    compute_all_lifecycles(conn, tokens, obs_end)
    conn.close()


def compute_all_lifecycles(conn, tokens, obs_end: date) -> None:
    # Rebuild from scratch: the cohort can change (e.g. cohort start set when a backfill completes),
    # and a token that left the cohort must not keep a stale lifecycle row.
    conn.execute("DELETE FROM lifecycles")
    n = 0
    for t in tokens:
        pools = [p["address"] for p in conn.execute("SELECT address FROM pools WHERE token_address=?", (t["address"],))]
        # Only compute when every pool's daily data was fetched successfully: never treat a failed
        # fetch as zero volume (which would fabricate deaths).
        states = conn.execute(
            f"SELECT pool, fetched_through FROM fetch_state WHERE kind='daily' AND pool IN ({','.join('?' * len(pools))})",
            pools,
        ).fetchall()
        if len(states) < len(pools) or any(not s["fetched_through"] for s in states):
            continue
        through = min(s["fetched_through"] for s in states)
        t_obs_end = min(obs_end, date.fromisoformat(through))
        rows = conn.execute(
            f"SELECT day, volume_usd FROM pool_daily WHERE pool IN ({','.join('?' * len(pools))})", pools
        ).fetchall()
        vol: dict[date, float] = {}
        for r in rows:
            d = date.fromisoformat(r["day"])
            vol[d] = vol.get(d, 0.0) + (r["volume_usd"] or 0.0)
        for thr in config.SENSITIVITY_THRESHOLDS_USD:
            cfg = LifecycleConfig(death_volume_usd=thr)
            lc = compute_lifecycle(t["birth_ts"], vol, t_obs_end, cfg)
            if lc is None:
                continue
            conn.execute(
                "INSERT OR REPLACE INTO lifecycles VALUES (?,?,?,?,?,?,?,?)",
                (t["address"], thr, cfg.death_days, t_obs_end.isoformat(), lc.duration, int(lc.event),
                 lc.death_date.isoformat() if lc.death_date else None, lc.observed_days),
            )
        n += 1
    conn.commit()
    log.info("lifecycles computed for %d tokens", n)


if __name__ == "__main__":
    main()
