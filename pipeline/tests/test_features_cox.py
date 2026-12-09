from datetime import datetime, timezone

import numpy as np
import pandas as pd
import pytest

from pipeline.cox import NUMERIC, fit_cox, predict_survival, prepare
from pipeline.features import authority_flag, birthday_features, design_row

BIRTH = int(datetime(2026, 12, 1, 22, 10, tzinfo=timezone.utc).timestamp())  # 1h50m before day end


def c(ts, close, vol):
    return (ts, close, close, close, close, vol)


def test_birthday_features_use_only_the_birth_day():
    t0 = BIRTH - 600  # 15m candle containing birth
    pool = [c(t0, 1.0, 100), c(t0 + 900, 2.0, 200), c(t0 + 3600, 1.0, 50), c(t0 + 3600 + 900, 0.5, 25),
            c(t0 + 7200 + 900, 9.0, 10_000)]  # last candle is on the next UTC day: ignored
    f = birthday_features(BIRTH, {"p": pool}, "p")
    assert f["first_hour_volume"] == pytest.approx(300 + 50)  # candles starting before birth+1h
    assert f["birthday_volume"] == pytest.approx(25)
    assert f["birthday_drawdown"] == pytest.approx(0.75)  # peak 2.0 -> 0.5
    assert f["birthday_hours"] == pytest.approx(110 / 60)
    assert f["launch_hour_utc"] == 22


def test_drawdown_inside_a_single_candle():
    f = birthday_features(BIRTH, {"p": [(BIRTH - 600, 3.0, 4.0, 2.0, 2.0, 100)]}, "p")
    assert f["birthday_drawdown"] == pytest.approx(0.5)


def test_volume_sums_across_pools():
    t0 = BIRTH - 600
    f = birthday_features(BIRTH, {"a": [c(t0, 1, 100)], "b": [c(t0 + 900, 1, 40)]}, "a")
    assert f["first_hour_volume"] == pytest.approx(140)


def test_authority_flag():
    assert authority_flag("no") == 0.0
    assert authority_flag("7xKX...address") == 1.0
    assert authority_flag(None) is None


def synthetic(n=1500, seed=0):
    """Higher first-hour volume -> lower hazard; drawdown -> higher hazard."""
    rng = np.random.default_rng(seed)
    rows = []
    for i in range(n):
        f = {"first_hour_volume": float(rng.lognormal(8, 2)), "birthday_volume": float(rng.lognormal(7, 2)),
             "birthday_drawdown": float(rng.uniform(0, 1)), "birthday_hours": float(rng.uniform(1, 24)),
             "launch_hour_utc": int(rng.integers(0, 24)), "weekend": int(rng.integers(0, 2)),
             "mint_live": float(rng.integers(0, 2)), "freeze_live": None}
        x = design_row(f)
        lin = -0.4 * (x["log_first_hour_volume"] - 8) + 1.5 * (x["birthday_drawdown"] - 0.5)
        t = rng.exponential(3.0 / np.exp(lin))
        cens = rng.uniform(2, 12)
        rows.append({**x, "duration": int(min(t, cens)) , "event": int(t <= cens), "weight": 1.0,
                     "launchpad": "pump.fun" if i % 3 else "Meteora DBC", "birth_ts": BIRTH + i * 60})
    return pd.DataFrame(rows)


def test_cox_recovers_direction_and_validates():
    df = synthetic()
    m = fit_cox(df)
    assert m["available"]
    coef = {c["name"]: c["coef"] for c in m["coefficients"]}
    assert coef["log_first_hour_volume"] < 0
    assert coef["birthday_drawdown"] > 0
    assert m["holdout"] and m["holdout"]["c_index"] > 0.6
    # prediction: a high-volume, low-drawdown launch survives better than the reverse
    good = predict_survival(m, {**df.iloc[0][NUMERIC].to_dict(), "log_first_hour_volume": 14, "birthday_drawdown": 0.0}, "pump.fun")
    bad = predict_survival(m, {**df.iloc[0][NUMERIC].to_dict(), "log_first_hour_volume": 3, "birthday_drawdown": 1.0}, "pump.fun")
    assert good["1"] > bad["1"]
    assert good["30"] is None  # beyond follow-up: not extrapolated


def test_prediction_follows_the_exported_formula():
    from pipeline.cox import _fit
    df = synthetic(800, seed=1)
    m = fit_cox(df)
    if m["strata"]:
        pytest.skip("stratified on this seed")
    X = prepare(df, m["launchpad_levels"])
    cph = _fit(X, None)
    row = X.drop(columns=["launchpad"]).iloc[[5]]
    r = float(cph.predict_partial_hazard(row).iloc[0])  # exp(beta . (x - mean))
    ours = predict_survival(m, row.iloc[0].to_dict(), df.iloc[5]["launchpad"])
    for p in m["baseline"]["all"]:
        if p["s0"] is not None:
            assert ours[str(p["t"])] == pytest.approx(p["s0"] ** r, rel=1e-6)


def test_kp_step_is_kaplan_meier_when_risks_are_equal():
    from pipeline.cox import _kp_alpha
    ones = np.ones(100)
    assert _kp_alpha(ones, ones, ones[:99], ones[:99]) == pytest.approx(0.01, abs=1e-6)
    assert _kp_alpha(ones, ones, ones[:30], ones[:30]) == pytest.approx(0.70, abs=1e-6)
    assert _kp_alpha(ones, ones, ones, ones) == 0.0


def test_baseline_is_right_when_most_tokens_die_on_the_same_day():
    """Real data: ~99% die on day 1. A continuous-time (Breslow) baseline gives about
    exp(-0.95) = 39% here; the average prediction must instead match the observed 5%."""
    rng = np.random.default_rng(3)
    n = 2000
    df = synthetic(n, seed=3)
    dies = rng.uniform(size=n) < 0.95
    df["duration"] = np.where(dies, 1, 5)
    df["event"] = dies.astype(int)
    m = fit_cox(df)
    X = prepare(df, m["launchpad_levels"])
    preds = [predict_survival(m, X.iloc[i].to_dict(), df.iloc[i]["launchpad"])["1"] for i in range(n)]
    assert np.mean(preds) == pytest.approx(1 - dies.mean(), abs=0.02)
    # about 100 tokens reach day 5, so day 7 is beyond follow-up and day 1 is estimated
    assert m["baseline"]["all"][1]["s0"] is None


def test_no_baseline_where_too_few_tokens_remain_at_risk():
    df = synthetic(1500, seed=4)
    df["duration"] = np.where(np.arange(len(df)) < 20, 9, np.minimum(df["duration"], 6))
    m = fit_cox(df)
    pts = {p["t"]: p["s0"] for p in m["baseline"][next(iter(m["baseline"]))]}
    assert pts[1] is not None
    assert pts[7] is None  # only 20 tokens followed past day 6


def test_cox_unavailable_without_enough_deaths():
    df = synthetic(100)
    df["event"] = 0
    assert fit_cox(df)["available"] is False
