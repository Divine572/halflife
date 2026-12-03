"""Write model outputs as static JSON for the web app (data/public/, committed as the judge sample).

    uv run python -m pipeline.export
"""
from __future__ import annotations

import json
import logging
import time
from datetime import datetime, timezone

from . import config, db
from .config import LifecycleConfig
from .models import MIN_GROUP_N, analyze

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


def main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    conn = db.connect()
    out_dir = config.PUBLIC_DIR
    out_dir.mkdir(parents=True, exist_ok=True)

    has_lc = conn.execute("SELECT name FROM sqlite_master WHERE name='lifecycles'").fetchone()
    results = {thr: analyze(conn, thr) if has_lc else None for thr in config.SENSITIVITY_THRESHOLDS_USD}
    obs_end = conn.execute("SELECT MAX(obs_end) FROM lifecycles").fetchone()[0] if has_lc else None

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
    }
    (out_dir / "meta.json").write_text(json.dumps(meta, indent=1))
    for thr, res in results.items():
        (out_dir / f"survival_{int(thr)}.json").write_text(json.dumps(res, indent=1))
    log.info("exported to %s (obs_end=%s)", out_dir, obs_end)


if __name__ == "__main__":
    main()
