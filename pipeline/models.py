"""Survival models: weighted Kaplan-Meier, discrete daily hazard, log-rank tests.

Weights are inverse sampling probabilities (1 / sample_rate), so launchpads sampled at
different rates combine into unbiased overall estimates. Reported at-risk counts are the
real (unweighted) number of tokens, so readers can judge precision.

Rules that keep numbers honest:
  * S(t) is reported only while tokens are still at risk at t; beyond the longest follow-up it
    is None ("not yet observable"), never the last value carried forward.
  * Median survival is None when the curve has not crossed 0.5 within follow-up.
  * Groups with fewer than MIN_GROUP_N tokens are reported as insufficient, not estimated.
  * Within a group, the curve, S(t) and the median stop at the first day with fewer than
    MIN_GROUP_N tokens still at risk (the same rule as the daily hazard): a day-1 figure from
    a handful of old-enough tokens is noise, however large the group is overall.
"""
from __future__ import annotations

import json
import math
import warnings

import numpy as np
import pandas as pd
from lifelines import KaplanMeierFitter
from lifelines.statistics import logrank_test, multivariate_logrank_test

from . import config, db
from .collect import LAUNCHPADS

MIN_GROUP_N = 30
REPORT_DAYS = (1, 7, 14, 30)

warnings.filterwarnings("ignore", message=".*weights are not integers.*")


def launchpad_of(dex_id: str) -> str:
    return LAUNCHPADS.get(dex_id, {}).get("launchpad", "Other")


def load_lifecycles(conn, death_volume_usd: float) -> pd.DataFrame:
    rows = conn.execute(
        """SELECT l.token, l.duration, l.event, l.obs_end, t.birth_ts, t.first_dex_id, t.sample_rate,
                  t.symbol, t.mint_authority, t.freeze_authority
           FROM lifecycles l JOIN tokens t ON t.address = l.token
           WHERE l.death_volume_usd = ?""",
        (death_volume_usd,),
    ).fetchall()
    df = pd.DataFrame([dict(r) for r in rows])
    if df.empty:
        return df
    df["weight"] = 1.0 / df["sample_rate"]
    df["launchpad"] = df["first_dex_id"].map(launchpad_of)
    birth = pd.to_datetime(df["birth_ts"], unit="s", utc=True)
    df["birth_week"] = (birth - pd.to_timedelta(birth.dt.weekday, unit="D")).dt.strftime("%Y-%m-%d")
    return df


def _clean(x):
    if x is None:
        return None
    x = float(x)
    return None if math.isnan(x) or math.isinf(x) else round(x, 6)


def km_summary(df: pd.DataFrame, label: str) -> dict:
    n = len(df)
    out = {"label": label, "n": n, "events": int(df["event"].sum()) if n else 0}
    if n < MIN_GROUP_N:
        out["insufficient"] = True
        return out
    kmf = KaplanMeierFitter()
    kmf.fit(df["duration"], df["event"], weights=df["weight"], label=label)
    sf = kmf.survival_function_[label]
    ci = kmf.confidence_interval_survival_function_
    max_t = int(df["duration"].max())

    curve = []
    for t in sf.index:
        t_int = int(t)
        at_risk = int((df["duration"] >= t_int).sum())
        if at_risk < MIN_GROUP_N:
            break  # too few tokens left to estimate from here on
        curve.append({
            "t": t_int,
            "s": _clean(sf.loc[t]),
            "lo": _clean(ci.iloc[:, 0].loc[t]),
            "hi": _clean(ci.iloc[:, 1].loc[t]),
            "at_risk": at_risk,
            "deaths": int(((df["duration"] == t_int) & (df["event"] == 1)).sum()),
        })

    def s_at(t: int):
        if t > max_t or (df["duration"] >= t).sum() < MIN_GROUP_N:
            return None
        return _clean(kmf.survival_function_at_times(t).iloc[0])

    # First day the (reliable part of the) curve is at or below one half, as lifelines defines it.
    med = next((p["t"] for p in curve if p["s"] is not None and p["s"] <= 0.5), None)
    out.update({
        "max_followup_days": max_t,
        "s_at": {str(t): s_at(t) for t in REPORT_DAYS},
        "median_days": None if med is None else _clean(med),
        "curve": curve,
        "hazard": daily_hazard(df),
    })
    return out


def daily_hazard(df: pd.DataFrame) -> list[dict]:
    """Discrete daily hazard h(t) = weighted deaths on day t / weighted tokens at risk on day t:
    the chance a token alive at the start of day t dies that day."""
    out = []
    for t in range(0, int(df["duration"].max()) + 1):
        risk = df[df["duration"] >= t]
        if len(risk) < MIN_GROUP_N:
            break
        died = risk[(risk["duration"] == t) & (risk["event"] == 1)]
        h = died["weight"].sum() / risk["weight"].sum()
        out.append({"t": t, "h": _clean(h), "at_risk": len(risk), "deaths": len(died)})
    return out


def logrank(df: pd.DataFrame, group_col: str = "launchpad") -> dict:
    """Log-rank tests on real token counts, deliberately unweighted.

    lifelines treats weights as frequency weights: a pump.fun token sampled at 2% would count as
    50 tokens and inflate every test statistic. The sampling rate is fixed per launchpad, so each
    group is a simple random sample of its launchpad and the unweighted test is already unbiased
    for comparing launchpads, with the right precision.
    """
    groups = df.groupby(group_col).filter(lambda g: len(g) >= MIN_GROUP_N).reset_index(drop=True)
    if groups[group_col].nunique() < 2:
        return {"available": False, "reason": "fewer than two groups with enough tokens"}
    if groups["event"].sum() < MIN_LOGRANK_EVENTS:
        return {"available": False, "reason": f"needs at least {MIN_LOGRANK_EVENTS} confirmed deaths"}
    mv = multivariate_logrank_test(groups["duration"], groups[group_col], groups["event"])
    names = sorted(groups[group_col].unique())
    ref = groups[group_col].value_counts().idxmax()
    pairwise = []
    for g in names:
        if g == ref:
            continue
        a = groups[groups[group_col] == ref].reset_index(drop=True)
        b = groups[groups[group_col] == g].reset_index(drop=True)
        r = logrank_test(a["duration"], b["duration"], a["event"], b["event"])
        pairwise.append({"a": ref, "b": g, "statistic": _clean(r.test_statistic), "p": _clean(r.p_value)})
    return {"available": True, "groups": names, "statistic": _clean(mv.test_statistic),
            "df": int(mv.degrees_of_freedom), "p": _clean(mv.p_value), "reference": ref, "pairwise": pairwise}


MIN_LOGRANK_EVENTS = 10
NO_DEATHS = "no confirmed deaths yet: a death needs {d} full days of low volume after launch day"


def analyze(conn, death_volume_usd: float) -> dict:
    return analyze_frame(load_lifecycles(conn, death_volume_usd), death_volume_usd)


def analyze_frame(df: pd.DataFrame, death_volume_usd: float) -> dict:
    if df.empty:
        return {"death_volume_usd": death_volume_usd, "n": 0, "overall": None, "by_launchpad": [], "by_week": []}
    events = int(df["event"].sum())
    if events == 0:
        # Before the first confirmed death every curve is trivially 100%: report nothing rather than "0% dead".
        reason = NO_DEATHS.format(d=config.LifecycleConfig().death_days)
        blank = lambda g, label: {"label": label, "n": len(g), "events": 0, "insufficient": True, "reason": reason}
        return {
            "death_volume_usd": death_volume_usd,
            "n": len(df),
            "overall": blank(df, "All tokens"),
            "by_launchpad": sorted((blank(g, k) for k, g in df.groupby("launchpad")), key=lambda x: -x["n"]),
            "by_week": sorted((blank(g, k) for k, g in df.groupby("birth_week")), key=lambda x: x["label"]),
            "logrank": {"available": False, "reason": reason},
        }
    by_lp = [km_summary(g, name) for name, g in df.groupby("launchpad")]
    by_week = [km_summary(g, wk) for wk, g in df.groupby("birth_week")]
    return {
        "death_volume_usd": death_volume_usd,
        "n": len(df),
        "overall": km_summary(df, "All tokens"),
        "by_launchpad": sorted(by_lp, key=lambda x: -x["n"]),
        "by_week": sorted(by_week, key=lambda x: x["label"]),
        "logrank": logrank(df),
    }


if __name__ == "__main__":
    conn = db.connect()
    print(json.dumps(analyze(conn, 1000)["overall"], indent=1)[:2000])
