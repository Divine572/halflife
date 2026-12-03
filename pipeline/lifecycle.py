"""Birth, death and right-censoring per token.

Days are UTC calendar days indexed from the birth day (day 0). Daily volume is USD summed
across all of the token's Solana pools; a day with no candle is a day with zero volume.

Death:  the first run of `death_days` consecutive days, each with volume < `death_volume_usd`,
        that lies entirely within the observed days. Time of death = first day of the run.
        With skip_birth_day, day 0 (a partial day) can never start a run.

Censoring: if no complete run is observed, the token is right-censored at the last day on
        which it is *known* to be alive:
          - no trailing low-volume run  -> censored at the last observed day L
          - trailing low run starting at s (shorter than death_days, so not yet decidable)
                                        -> censored at s - 1, because death at s is still possible
        This never counts a token as surviving days whose outcome we have not observed.

Durations are in days. An event at duration d means "died on day d"; a censored duration c
means "known alive through day c".
"""
from __future__ import annotations

from dataclasses import dataclass
from datetime import date, datetime, timedelta, timezone
from typing import Mapping

from .config import LifecycleConfig


@dataclass(frozen=True)
class Lifecycle:
    duration: int          # days
    event: bool            # True = died, False = right-censored
    death_date: date | None
    observed_days: int     # L + 1, number of observed days including the birth day


def utc_date(ts: int) -> date:
    return datetime.fromtimestamp(ts, tz=timezone.utc).date()


def compute_lifecycle(
    birth_ts: int,
    daily_volume: Mapping[date, float],
    obs_end: date,
    cfg: LifecycleConfig | None = None,
) -> Lifecycle | None:
    """`obs_end` is the last *complete* UTC day observed. Returns None if born after obs_end."""
    cfg = cfg or LifecycleConfig()
    birth = utc_date(birth_ts)
    L = (obs_end - birth).days
    if L < 0:
        return None

    low = [daily_volume.get(birth + timedelta(days=i), 0.0) < cfg.death_volume_usd for i in range(L + 1)]
    first = 1 if cfg.skip_birth_day else 0
    D = cfg.death_days

    run_start, run_len = None, 0
    for i in range(first, L + 1):
        if low[i]:
            if run_len == 0:
                run_start = i
            run_len += 1
            if run_len == D:
                return Lifecycle(run_start, True, birth + timedelta(days=run_start), L + 1)
        else:
            run_start, run_len = None, 0

    if run_len > 0:  # trailing undecided low run
        return Lifecycle(max(run_start - 1, 0), False, None, L + 1)
    return Lifecycle(L, False, None, L + 1)


def aggregate_daily_volume(ohlcv_lists: list[list[list[float]]]) -> dict[date, float]:
    """Sum USD volume per UTC day across several pools' daily ohlcv_list
    ([timestamp, open, high, low, close, volume] rows, any order)."""
    out: dict[date, float] = {}
    for rows in ohlcv_lists:
        for row in rows:
            d = utc_date(int(row[0]))
            out[d] = out.get(d, 0.0) + float(row[5] or 0.0)
    return out
