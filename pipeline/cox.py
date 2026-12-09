"""Cox proportional hazards on launch covariates, with a proportional-hazards check,
temporal hold-out validation (C-index on the most recent launches) and an export the web
lookup can apply directly:  S(t | x) = S0_stratum(t) ** exp(sum_i beta_i * (x_i - mean_i)).
"""
from __future__ import annotations

import logging
import math
import warnings

import numpy as np
import pandas as pd
from lifelines import CoxPHFitter
from lifelines.statistics import proportional_hazard_test

from .models import MIN_GROUP_N, REPORT_DAYS

log = logging.getLogger("halflife.cox")

NUMERIC = [
    "log_first_hour_volume", "log_birthday_volume", "birthday_drawdown", "birthday_hours",
    "mint_live", "mint_unknown", "freeze_live", "freeze_unknown", "hour_sin", "hour_cos", "weekend",
]
PH_ALPHA = 0.01
HOLDOUT_FRACTION = 0.2
MIN_EVENTS = 50

warnings.filterwarnings("ignore", category=RuntimeWarning, module="lifelines")


def _launchpad_levels(df: pd.DataFrame) -> list[str]:
    counts = df["launchpad"].value_counts()
    return [lp for lp, n in counts.items() if n >= MIN_GROUP_N]


def prepare(df: pd.DataFrame, levels: list[str]) -> pd.DataFrame:
    """Design matrix: numeric covariates + launchpad dummies (reference = most common level)."""
    X = df[NUMERIC + ["duration", "event", "weight"]].copy()
    lp = df["launchpad"].where(df["launchpad"].isin(levels), "Other")
    X["launchpad"] = lp
    for level in levels[1:] + (["Other"] if (lp == "Other").any() else []):
        X[f"lp_{level}"] = (lp == level).astype(float)
    # drop constant columns: they carry no information and break the fit
    const = [c for c in X.columns if c not in ("duration", "event", "weight", "launchpad") and X[c].nunique() <= 1]
    return X.drop(columns=const)


def _fit(X: pd.DataFrame, strata: list[str] | None) -> CoxPHFitter:
    cols = [c for c in X.columns if not (strata and c.startswith("lp_"))]
    data = X[cols] if strata else X.drop(columns=["launchpad"])[[c for c in cols if c != "launchpad"]]
    cph = CoxPHFitter(penalizer=0.01)
    cph.fit(data, duration_col="duration", event_col="event", weights_col="weight", robust=True, strata=strata)
    return cph


def _kp_alpha(r_risk: np.ndarray, w_risk: np.ndarray, r_dead: np.ndarray, w_dead: np.ndarray) -> float:
    """Kalbfleisch-Prentice conditional survival for one tied event time: the alpha in (0, 1)
    that solves  sum_dead w r / (1 - alpha^r) = sum_risk w r.  The left side falls as alpha
    falls, so bisection finds it."""
    target = float((w_risk * r_risk).sum())

    def lhs(a: float) -> float:
        return float((w_dead * r_dead / -np.expm1(r_dead * math.log(a))).sum())

    if lhs(1e-12) >= target:  # everyone at risk died
        return 0.0
    lo, hi = 1e-12, 1.0 - 1e-12
    for _ in range(100):
        mid = (lo + hi) / 2
        if lhs(mid) > target:
            hi = mid
        else:
            lo = mid
    return (lo + hi) / 2


def kp_baseline(cph: CoxPHFitter, X: pd.DataFrame, strata: list[str] | None, days: list[int]) -> dict[str, list[dict]]:
    """Baseline survival S0(t) at the mean covariates, by the Kalbfleisch-Prentice estimator.

    lifelines' Breslow baseline treats time as continuous: with daily data where most
    tokens die on the same day, it gives exp(-0.99) = 37% instead of 1% for a day on which
    99% die. Kalbfleisch-Prentice is the discrete-time estimator and matches Kaplan-Meier
    when all covariates are equal. Days with fewer than MIN_GROUP_N tokens at risk get None."""
    cov = list(cph.params_.index)
    mean = cph._norm_mean[cov]
    lin = (X[cov].astype(float) - mean).to_numpy() @ cph.params_.to_numpy()
    r_all = np.exp(lin)
    groups = X.groupby("launchpad").groups.items() if strata else [("all", X.index)]
    out: dict[str, list[dict]] = {}
    max_t = int(X["duration"].max())
    for name, idx in groups:
        pos = X.index.get_indexer(idx)
        dur = X["duration"].to_numpy()[pos]
        ev = X["event"].to_numpy()[pos].astype(bool)
        w = X["weight"].to_numpy()[pos].astype(float)
        r = r_all[pos]
        s, curve = 1.0, {}
        for t in sorted(set(dur[ev])):
            risk = dur >= t
            dead = ev & (dur == t)
            s *= _kp_alpha(r[risk], w[risk], r[dead], w[dead])
            curve[t] = s
        pts = []
        for t in days:
            # same rule as the Kaplan-Meier curves: no estimate where fewer than
            # MIN_GROUP_N tokens are still at risk
            if t > max_t or int((dur >= t).sum()) < MIN_GROUP_N:
                pts.append({"t": t, "s0": None})
                continue
            past = [v for k, v in curve.items() if k <= t]
            pts.append({"t": t, "s0": float(past[-1]) if past else 1.0})
        out[str(name)] = pts
    return out


def _ph_violations(cph: CoxPHFitter, X: pd.DataFrame, strata) -> list[dict]:
    data = X.drop(columns=["launchpad"]) if not strata else X[[c for c in X.columns if not c.startswith("lp_")]]
    res = proportional_hazard_test(cph, data, time_transform="rank")
    s = res.summary
    return [{"covariate": str(idx if not isinstance(idx, tuple) else idx[0]), "p": float(row["p"])} for idx, row in s.iterrows()]


def fit_cox(df: pd.DataFrame) -> dict:
    if df.empty or df["event"].sum() < MIN_EVENTS:
        return {"available": False, "reason": f"needs at least {MIN_EVENTS} observed deaths with launch covariates",
                "n": int(len(df)), "events": int(df["event"].sum()) if len(df) else 0}

    levels = _launchpad_levels(df)
    X = prepare(df, levels)

    # --- proportional hazards check on the full data; stratify on launchpad if its dummies fail
    cph = _fit(X, None)
    ph = _ph_violations(cph, X, None)
    lp_fail = any(r["covariate"].startswith("lp_") and r["p"] < PH_ALPHA for r in ph)
    strata = ["launchpad"] if lp_fail and len(levels) > 1 else None
    if strata:
        cph = _fit(X, strata)
        ph = _ph_violations(cph, X, strata)

    # --- temporal hold-out: most recent launches
    order = df["birth_ts"].sort_values().index
    cut = int(len(order) * (1 - HOLDOUT_FRACTION))
    train_idx, test_idx = order[:cut], order[cut:]
    holdout = None
    if X.loc[test_idx, "event"].sum() >= 10 and X.loc[train_idx, "event"].sum() >= MIN_EVENTS:
        Xtr, Xte = prepare(df.loc[train_idx], levels), prepare(df.loc[test_idx], levels)
        Xte = Xte.reindex(columns=Xtr.columns, fill_value=0.0)
        m = _fit(Xtr, strata)
        te = Xte.drop(columns=["launchpad"]) if not strata else Xte[[c for c in Xte.columns if not c.startswith("lp_")]]
        holdout = {
            "c_index": float(m.score(te, scoring_method="concordance_index")),
            "n_train": int(len(train_idx)), "n_test": int(len(test_idx)),
            "test_births_from": int(df.loc[test_idx, "birth_ts"].min()),
        }

    # --- export the full-data model
    max_t = int(df["duration"].max())
    baseline = kp_baseline(cph, X, strata, REPORT_DAYS)

    summ = cph.summary
    coefs = [
        {"name": n, "coef": float(summ.loc[n, "coef"]), "hr": float(summ.loc[n, "exp(coef)"]),
         "hr_lo": float(summ.loc[n, "exp(coef) lower 95%"]), "hr_hi": float(summ.loc[n, "exp(coef) upper 95%"]),
         "p": float(summ.loc[n, "p"])}
        for n in summ.index
    ]
    return {
        "available": True,
        "n": int(len(df)), "events": int(df["event"].sum()), "max_followup_days": max_t,
        "covariates": list(cph.params_.index),
        "coefficients": coefs,
        "norm_mean": {k: float(v) for k, v in cph._norm_mean.items()},
        "strata": strata, "launchpad_levels": levels,
        "baseline": baseline,
        "c_index_train": float(cph.concordance_index_),
        "holdout": holdout,
        "ph_test": ph,
        "ph_alpha": PH_ALPHA,
        "stratified_because_ph_failed": bool(strata),
    }


def predict_survival(model: dict, x: dict, launchpad: str) -> dict[str, float | None]:
    """Reference implementation of the web lookup's prediction (kept in sync with web/lib/cox.ts)."""
    lp = launchpad if launchpad in model["launchpad_levels"] else "Other"
    row = dict(x)
    for c in model["covariates"]:
        if c.startswith("lp_"):
            row[c] = 1.0 if c == f"lp_{lp}" else 0.0
    lin = sum(c["coef"] * (row.get(c["name"], 0.0) - model["norm_mean"][c["name"]]) for c in model["coefficients"])
    key = lp if model["strata"] else "all"
    base = model["baseline"].get(key) or model["baseline"].get("all")
    if base is None:
        return {str(t): None for t in REPORT_DAYS}
    return {str(p["t"]): (None if p["s0"] is None else p["s0"] ** math.exp(lin)) for p in base}
