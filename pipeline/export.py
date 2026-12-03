"""Write model outputs as static JSON for the web app (web/data/, committed so the site runs without an API key).

    uv run python -m pipeline.export
"""
from __future__ import annotations

import json
import logging
import time
from datetime import datetime, timezone

from . import config, db
from .config import LifecycleConfig
from .ingest import SCHEMA as INGEST_SCHEMA
from .cox import fit_cox
from .features import build_feature_frame
from .collect import LAUNCHPADS
from .models import MIN_GROUP_N, analyze
from .report import write_reports

log = logging.getLogger("halflife.export")


def iso(ts) -> str | None:
    return datetime.fromtimestamp(int(ts), tz=timezone.utc).isoformat().replace("+00:00", "Z") if ts else None


def collection_stats(conn) -> dict:
    q = lambda sql, *a: conn.execute(sql, a).fetchone()[0]
    cohort_start = int(db.get_meta(conn, "cohort_start_ts", "0") or 0)
    dex_counts = conn.execute(
        "SELECT first_dex_id, COUNT(*) n, SUM(sampled) s FROM tokens WHERE birth_ts >= ? GROUP BY 1 ORDER BY 2 DESC",
        (cohort_start,),
    ).fetchall()
    return {
        "cohort_start": iso(cohort_start),
        "newest_pool_seen": iso(db.get_meta(conn, "hwm_created_ts")),
        "pools_discovered": q("SELECT COUNT(*) FROM pools WHERE source='megafilter'"),
        "tokens_born_in_window": q("SELECT COUNT(*) FROM tokens WHERE birth_ts >= ?", cohort_start),
        "tokens_sampled": q("SELECT COUNT(*) FROM tokens WHERE birth_ts >= ? AND sampled=1", cohort_start),
        "tokens_with_lifecycle": q("SELECT COUNT(DISTINCT token) FROM lifecycles"),
        "tokens_pre_cohort_excluded": q("SELECT COUNT(*) FROM tokens WHERE cohort_status='pre_cohort'"),
        "first_pool_dex_counts": [{"dex_id": r[0], "tokens": r[1], "sampled": r[2]} for r in dex_counts],
        "collector_runs": q("SELECT COUNT(*) FROM collector_runs"),
        "collector_late_arrivals": q("SELECT COALESCE(SUM(late_arrivals),0) FROM collector_runs"),
    }


def launch_census(conn, top_n: int = 6) -> dict:
    """Real-time census of tokens born on launchpad bonding curves, from discovery data
    (every pool, not just the sample).
    Only complete hours inside the collected range are reported."""
    from .collect import is_launchpad_dex
    from .models import launchpad_of

    cohort_start = int(db.get_meta(conn, "cohort_start_ts", "0") or 0)
    lo = conn.execute("SELECT MIN(created_ts), MAX(created_ts) FROM pools WHERE source='megafilter'").fetchone()
    if not lo[0]:
        return {"hours": [], "launchpads": [], "groups": []}
    first_full = (max(lo[0], cohort_start) // 3600 + 1) * 3600
    last_full = (int(db.get_meta(conn, "hwm_created_ts", "0")) // 3600) * 3600  # exclusive
    rows = conn.execute(
        "SELECT (birth_ts/3600)*3600 h, first_dex_id, COUNT(*) FROM tokens"
        " WHERE birth_ts >= ? AND birth_ts < ? AND cohort_status != 'pre_cohort' GROUP BY 1, 2",
        (first_full, last_full),
    ).fetchall()
    # Only launchpad-born tokens: a first-seen AMM pool can be an older token graduating.
    rows = [r for r in rows if is_launchpad_dex(r[1])]
    totals: dict[str, int] = {}
    for _, dex, n in rows:
        totals[launchpad_of(dex)] = totals.get(launchpad_of(dex), 0) + n
    ranked = sorted(totals.items(), key=lambda kv: -kv[1])
    groups = [g for g, _ in ranked if g != "Other"][:top_n]
    hours: dict[int, dict] = {}
    for h, dex, n in rows:
        g = launchpad_of(dex)
        g = g if g in groups else "Other"
        hours.setdefault(h, {"t": iso(h), **{k: 0 for k in groups + ["Other"]}})[g] += n
    span_h = max(1, (last_full - first_full) / 3600)
    total = sum(totals.values())
    return {
        "from": iso(first_full),
        "to": iso(last_full),
        "hours_covered": int(span_h),
        "tokens": total,
        "tokens_per_day": round(total / span_h * 24) if span_h >= 1 else None,
        "groups": groups + ["Other"],
        "launchpads": [{"launchpad": g, "tokens": n, "share": round(n / total, 4)} for g, n in ranked],
        "hours": [hours[h] for h in sorted(hours)],
    }


def main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    conn = db.connect()
    conn.executescript(INGEST_SCHEMA)
    out_dir = config.PUBLIC_DIR
    out_dir.mkdir(parents=True, exist_ok=True)

    results = {thr: analyze(conn, thr) for thr in config.SENSITIVITY_THRESHOLDS_USD}
    obs_end = conn.execute("SELECT MAX(obs_end) FROM lifecycles").fetchone()[0]

    cfg = LifecycleConfig()
    meta = {
        "generated_at": iso(time.time()),
        "obs_end": obs_end,
        "definitions": {
            "birth": "pool_created_at of the token's first Solana pool",
            "death_volume_usd": cfg.death_volume_usd,
            "death_days": cfg.death_days,
            "skip_birth_day": cfg.skip_birth_day,
            "sensitivity_thresholds_usd": list(config.SENSITIVITY_THRESHOLDS_USD),
            "min_group_n": MIN_GROUP_N,
        },
        "sampling": {"rates_by_first_dex": config.SAMPLE_RATES, "default_rate": config.SAMPLE_RATE_DEFAULT},
        "collection": collection_stats(conn),
        "attribution": {"text": "Data from CoinGecko", "url": "https://www.coingecko.com/en/api"},
        "launchpad_map": {k: {"label": v["launchpad"], "kind": v["kind"]} for k, v in LAUNCHPADS.items()},
    }
    last_run = conn.execute("SELECT finished, mode, note FROM collector_runs ORDER BY finished DESC LIMIT 1").fetchone()
    meta["collection"]["last_run"] = {"finished": iso(last_run[0]), "mode": last_run[1], "ok": not last_run[2]} if last_run else None
    (out_dir / "meta.json").write_text(json.dumps(meta, indent=1))
    (out_dir / "census.json").write_text(json.dumps(launch_census(conn), indent=1))
    try:
        model = fit_cox(build_feature_frame(conn, cfg.death_volume_usd))
    except Exception as e:  # never publish a half-fitted model
        log.exception("cox fit failed")
        model = {"available": False, "reason": f"fit failed: {e!r}"[:300]}
    model["death_volume_usd"] = cfg.death_volume_usd
    (out_dir / "cox.json").write_text(json.dumps(model, indent=1))
    write_reports(conn)
    for thr, res in results.items():
        (out_dir / f"survival_{int(thr)}.json").write_text(json.dumps(res, indent=1))
    log.info("exported to %s (obs_end=%s)", out_dir, obs_end)


if __name__ == "__main__":
    main()
