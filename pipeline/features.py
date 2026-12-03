"""Launch covariates for the Cox model. Every covariate is measured on the token's birth UTC day
(day 0) or at launch. Day 0 can never start a death run, so all of them are known before the
earliest possible death: no lookahead.

    first_hour_volume    USD volume (all pools) in 15m candles starting within 1h of birth, capped at day end
    birthday_volume      USD volume (all pools) over the rest of the birth day
    birthday_drawdown    max fall from the running peak (candle highs) to a close, birth pool, birth day (0..1)
    birthday_hours       hours between birth and the end of the birth day (exposure for the two above)
    mint_live/freeze_live  authority still set, from Token Info fetched before day 1; else unknown
    launch_hour_utc, weekend
"""
from __future__ import annotations

import math
from datetime import datetime, timedelta, timezone

import pandas as pd

from . import db
from .models import launchpad_of


def day_bounds(birth_ts: int) -> tuple[int, int]:
    d = datetime.fromtimestamp(birth_ts, tz=timezone.utc).date()
    start = int(datetime(d.year, d.month, d.day, tzinfo=timezone.utc).timestamp())
    return start, start + 86400


def authority_flag(value) -> float | None:
    """'no' (or empty) -> 0, any other value (an address / 'yes') -> 1, missing -> None (unknown)."""
    if value is None:
        return None
    v = str(value).strip().lower()
    return 0.0 if v in {"", "no", "none", "null", "false", "revoked"} else 1.0


def birthday_features(birth_ts: int, candles_by_pool: dict[str, list[tuple]], birth_pool: str) -> dict:
    """candles_by_pool: pool -> [(ts, open, high, low, close, volume), ...] 15-minute candles."""
    _, day_end = day_bounds(birth_ts)
    v1h = vrest = 0.0
    for rows in candles_by_pool.values():
        for ts, _o, _h, _l, _c, v in rows:
            if ts >= day_end or ts + 900 <= birth_ts:
                continue
            if ts < birth_ts + 3600:
                v1h += v or 0.0
            else:
                vrest += v or 0.0
    peak, dd = None, 0.0
    # Running peak uses candle highs (a candle's high always precedes or equals its close),
    # so a pump-and-dump inside one 15m candle still registers.
    for ts, _o, h, _l, c, _v in sorted(candles_by_pool.get(birth_pool, [])):
        if ts >= day_end or not c:
            continue
        top = max(h or c, c)
        peak = top if peak is None else max(peak, top)
        dd = max(dd, 1 - c / peak)
    birth = datetime.fromtimestamp(birth_ts, tz=timezone.utc)
    return {
        "first_hour_volume": v1h,
        "birthday_volume": vrest,
        "birthday_drawdown": dd if peak is not None else None,
        "birthday_hours": (day_end - birth_ts) / 3600,
        "launch_hour_utc": birth.hour,
        "weekend": int(birth.weekday() >= 5),
    }


def design_row(f: dict) -> dict:
    """Numeric model inputs from raw features (shared with the web lookup, see web/lib/cox.ts)."""
    h = f["launch_hour_utc"]
    mint, freeze = f.get("mint_live"), f.get("freeze_live")
    return {
        "log_first_hour_volume": math.log1p(f["first_hour_volume"]),
        "log_birthday_volume": math.log1p(f["birthday_volume"]),
        "birthday_drawdown": f["birthday_drawdown"] if f["birthday_drawdown"] is not None else 0.0,
        "birthday_hours": f["birthday_hours"],
        "mint_live": mint or 0.0,
        "mint_unknown": float(mint is None),
        "freeze_live": freeze or 0.0,
        "freeze_unknown": float(freeze is None),
        "hour_sin": math.sin(2 * math.pi * h / 24),
        "hour_cos": math.cos(2 * math.pi * h / 24),
        "weekend": float(f["weekend"]),
    }


def build_feature_frame(conn, death_volume_usd: float = 1000) -> pd.DataFrame:
    """One row per cohort token with a lifecycle and complete birth-day candles."""
    tokens = conn.execute(
        """SELECT t.address, t.birth_ts, t.first_pool, t.first_dex_id, t.sample_rate, t.mint_authority,
                  t.freeze_authority, t.info_fetched_at, l.duration, l.event
           FROM tokens t JOIN lifecycles l ON l.token = t.address AND l.death_volume_usd = ?""",
        (death_volume_usd,),
    ).fetchall()
    out = []
    for t in tokens:
        _, day_end = day_bounds(t["birth_ts"])
        pools = [r[0] for r in conn.execute(
            "SELECT address FROM pools WHERE token_address=? AND created_ts < ?", (t["address"], day_end))]
        if not pools:
            continue
        ph = ",".join("?" * len(pools))
        done = conn.execute(
            f"SELECT COUNT(*) FROM fetch_state WHERE kind='m15_birthday' AND fetched_through='done' AND pool IN ({ph})", pools
        ).fetchone()[0]
        if done < len(pools):
            continue  # never fill missing candles with zeros
        candles: dict[str, list[tuple]] = {p: [] for p in pools}
        for r in conn.execute(f"SELECT pool, ts, open, high, low, close, volume_usd FROM pool_m15 WHERE pool IN ({ph})", pools):
            candles[r[0]].append(tuple(r[1:]))
        f = birthday_features(t["birth_ts"], candles, t["first_pool"])
        info_in_time = t["info_fetched_at"] is not None and t["info_fetched_at"] < day_end
        f["mint_live"] = authority_flag(t["mint_authority"]) if info_in_time else None
        f["freeze_live"] = authority_flag(t["freeze_authority"]) if info_in_time else None
        out.append({
            "token": t["address"], "birth_ts": t["birth_ts"], "duration": t["duration"], "event": t["event"],
            "weight": 1.0 / t["sample_rate"], "launchpad": launchpad_of(t["first_dex_id"]),
            **{k: f[k] for k in ("first_hour_volume", "birthday_volume", "birthday_drawdown", "mint_live", "freeze_live")},
            **design_row(f),
        })
    return pd.DataFrame(out)


if __name__ == "__main__":
    df = build_feature_frame(db.connect())
    print(df.describe(include="all").T if not df.empty else "no feature rows yet")
