import pandas as pd
import pytest

from pipeline.models import MIN_GROUP_N, daily_hazard, km_summary, logrank


def frame(durations, events, weight=1.0):
    return pd.DataFrame({"duration": durations, "event": events, "weight": weight})


def test_unweighted_km_matches_hand_calculation():
    # 120 tokens: 60 die on day 1, 30 censored at day 2, 30 die on day 3.
    df = frame([1] * 60 + [2] * 30 + [3] * 30, [1] * 60 + [0] * 30 + [1] * 30)
    s = km_summary(df, "x")
    assert s["s_at"]["1"] == pytest.approx(0.5)
    # day 3: 30 at risk, 30 die -> S(3) = 0.5 * 0 = 0
    curve = {p["t"]: p["s"] for p in s["curve"]}
    assert curve[3] == pytest.approx(0.0)
    assert s["median_days"] == pytest.approx(1.0)


def test_survival_not_reported_beyond_followup():
    df = frame([2] * 40, [0] * 40)
    s = km_summary(df, "x")
    assert s["s_at"]["1"] == pytest.approx(1.0)
    assert s["s_at"]["7"] is None and s["s_at"]["30"] is None
    assert s["median_days"] is None  # never crossed 0.5


def test_weights_reweight_strata():
    # Group A (sampled at 10%, weight 10): all die day 1. Group B (weight 1): all censored.
    a = frame([1] * 30, [1] * 30, weight=10.0)
    b = frame([5] * 30, [0] * 30, weight=1.0)
    s = km_summary(pd.concat([a, b]), "x")
    # Weighted share dying on day 1 = 300 / 330
    assert s["s_at"]["1"] == pytest.approx(30 / 330)


def test_small_groups_are_not_estimated():
    s = km_summary(frame([1] * (MIN_GROUP_N - 1), [1] * (MIN_GROUP_N - 1)), "x")
    assert s["insufficient"] is True and "s_at" not in s


def test_daily_hazard():
    df = frame([1] * 20 + [2] * 40, [1] * 20 + [1] * 10 + [0] * 30)
    h = {p["t"]: p for p in daily_hazard(df)}
    assert h[1]["h"] == pytest.approx(20 / 60)
    assert h[2]["h"] == pytest.approx(10 / 40)


def test_logrank_with_filtered_small_group_and_weights():
    """Regression: a small group filtered out leaves a non-contiguous index; weights must still align."""
    import numpy as np
    rng = np.random.default_rng(1)
    rows = []
    for lp, n, scale, w in [("Bags", 5, 2.0, 10.0), ("pump.fun", 200, 1.0, 50.0), ("Meteora DBC", 80, 4.0, 10.0), ("stonk.fun", 60, 2.0, 10.0)]:
        for _ in range(n):
            rows.append({"launchpad": lp, "duration": int(rng.exponential(scale)) + 1, "event": int(rng.random() < 0.8), "weight": w})
    df = pd.DataFrame(rows).sample(frac=1, random_state=0)  # shuffled, so groups interleave in the index
    r = logrank(df)
    assert r["available"]
    assert "Bags" not in r["groups"]
    assert r["reference"] == "pump.fun"
    assert len(r["pairwise"]) == 2
    assert r["p"] < 0.05


def test_no_estimates_before_first_confirmed_death():
    from pipeline.models import analyze_frame
    df = frame([1, 2, 1, 2] * 20, [0] * 80)
    df["launchpad"], df["birth_week"] = "pump.fun", "2026-11-30"
    r = analyze_frame(df, 1000)
    assert r["overall"]["insufficient"] and "s_at" not in r["overall"]
    assert all(g["insufficient"] for g in r["by_launchpad"] + r["by_week"])
    assert r["logrank"]["available"] is False


def test_estimates_stop_when_too_few_tokens_remain_at_risk():
    # 100 tokens, but only 5 are old enough to reach day 1, and all 5 die there. The group is
    # big enough overall, yet "100% dead by day 1" from 5 tokens must not be reported.
    rows = [(0, 0)] * 95 + [(1, 1)] * 5
    s = km_summary(pd.DataFrame(rows, columns=["duration", "event"]).assign(weight=1.0), "g")
    assert not s.get("insufficient")
    assert s["s_at"]["1"] is None
    assert s["median_days"] is None
    assert [p["t"] for p in s["curve"]] == [0]
    assert all(p["at_risk"] >= MIN_GROUP_N for p in s["curve"])


def test_median_from_reliable_part_of_curve():
    # 60 tokens reach day 1 and 40 of them die there: S(1) = 1/3, so the median is day 1.
    rows = [(1, 1)] * 40 + [(2, 0)] * 20
    s = km_summary(pd.DataFrame(rows, columns=["duration", "event"]).assign(weight=1.0), "g")
    assert s["s_at"]["1"] == pytest.approx(1 / 3, abs=1e-6)
    assert s["median_days"] == 1


def test_logrank_ignores_sampling_weights():
    """Sampling weights must not act as frequency weights: scaling them must not change the test."""
    import numpy as np
    rng = np.random.default_rng(2)
    rows = [{"launchpad": lp, "duration": int(rng.exponential(sc)) + 1, "event": int(rng.random() < 0.8), "weight": 1.0}
            for lp, n, sc in [("pump.fun", 120, 1.0), ("Meteora DBC", 60, 1.6)] for _ in range(n)]
    df = pd.DataFrame(rows)
    base = logrank(df)
    heavy = logrank(df.assign(weight=np.where(df["launchpad"] == "pump.fun", 50.0, 10.0)))
    assert heavy["statistic"] == pytest.approx(base["statistic"])
    assert heavy["pairwise"][0]["p"] == pytest.approx(base["pairwise"][0]["p"])
