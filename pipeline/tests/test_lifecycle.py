from datetime import date, datetime, timedelta, timezone

import pytest

from pipeline.config import LifecycleConfig
from pipeline.lifecycle import aggregate_daily_volume, compute_lifecycle

BIRTH = date(2026, 12, 1)
CFG = LifecycleConfig(death_volume_usd=1000, death_days=3, skip_birth_day=True)


def ts(d: date, hour: int = 12) -> int:
    return int(datetime(d.year, d.month, d.day, hour, tzinfo=timezone.utc).timestamp())


def vols(*values):
    """vols(a, b, c) -> {day0: a, day1: b, ...}; None = no candle that day."""
    return {BIRTH + timedelta(days=i): v for i, v in enumerate(values) if v is not None}


def life(values, L, cfg=CFG, birth_hour=12):
    return compute_lifecycle(ts(BIRTH, birth_hour), vols(*values), BIRTH + timedelta(days=L), cfg)


def test_dies_immediately_after_birth_day():
    lc = life([50_000, 10, 10, 10, 10], L=4)
    assert (lc.duration, lc.event, lc.death_date) == (1, True, BIRTH + timedelta(days=1))


def test_missing_days_count_as_zero_volume():
    lc = life([50_000], L=5)  # no candles after the birth day
    assert (lc.duration, lc.event) == (1, True)


def test_recovery_breaks_a_run():
    lc = life([5000, 10, 10, 5000, 10, 10, 10], L=6)
    assert (lc.duration, lc.event) == (4, True)


def test_never_low_is_censored_at_last_observed_day():
    lc = life([5000] * 8, L=7)
    assert (lc.duration, lc.event, lc.observed_days) == (7, False, 8)


def test_trailing_partial_run_is_censored_before_the_run():
    # Days 5,6 are low but only 2 of the 3 required days are observed: death at day 5 is
    # still possible, so the token is only known alive through day 4.
    lc = life([5000, 5000, 5000, 5000, 5000, 10, 10], L=6)
    assert (lc.duration, lc.event) == (4, False)


def test_run_completing_exactly_on_last_observed_day_is_an_event():
    lc = life([5000, 5000, 10, 10, 10], L=4)
    assert (lc.duration, lc.event) == (2, True)


def test_threshold_is_strictly_below():
    lc = life([5000, 1000, 1000, 1000], L=3)
    assert lc.event is False


def test_birth_day_cannot_start_a_run():
    # Born 23:50: tiny day-0 volume. Days 1-2 low, day 3 alive. Without skipping day 0
    # this would be a death at day 0.
    lc = life([5, 10, 10, 5000], L=3, birth_hour=23)
    assert lc.event is False and lc.duration == 3
    lc2 = life([5, 10, 10, 5000], L=3, cfg=LifecycleConfig(1000, 3, skip_birth_day=False))
    assert (lc2.duration, lc2.event) == (0, True)


def test_partial_run_starting_day_one_censors_at_zero():
    lc = life([5000, 10], L=1)
    assert (lc.duration, lc.event) == (0, False)


def test_born_on_obs_end_day_is_censored_at_zero():
    lc = life([5000], L=0)
    assert (lc.duration, lc.event, lc.observed_days) == (0, False, 1)


def test_born_after_obs_end_is_excluded():
    assert compute_lifecycle(ts(BIRTH), {}, BIRTH - timedelta(days=1), CFG) is None


def test_volume_after_obs_end_is_ignored():
    v = vols(5000, 10, 10, 5000)  # day 3 is after obs_end below
    lc = compute_lifecycle(ts(BIRTH), v, BIRTH + timedelta(days=2), CFG)
    assert (lc.duration, lc.event) == (0, False)  # trailing run days 1-2, undecided


def test_threshold_sensitivity_changes_outcome():
    values = [50_000, 700, 700, 700]
    assert life(values, 3, LifecycleConfig(500, 3)).event is False
    assert life(values, 3, LifecycleConfig(1000, 3)).event is True


def test_aggregate_sums_pools_per_day():
    d0 = ts(BIRTH, 0)
    pool_a = [[d0, 1, 1, 1, 1, 600.0], [d0 + 86400, 1, 1, 1, 1, 100.0]]
    pool_b = [[d0, 1, 1, 1, 1, 500.0]]
    agg = aggregate_daily_volume([pool_a, pool_b])
    assert agg[BIRTH] == pytest.approx(1100.0)
    assert agg[BIRTH + timedelta(days=1)] == pytest.approx(100.0)
