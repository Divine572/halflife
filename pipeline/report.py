"""Weekly report: one note per ISO launch week, built only from data (no free-form claims).

Writes web/data/reports/index.json, web/data/reports/<week>.json and <week>.md.

    uv run python -m pipeline.report
"""
from __future__ import annotations

import json
import logging
from datetime import datetime, timedelta, timezone

import pandas as pd

from . import config, db
from .collect import is_launchpad_dex
from .models import MIN_GROUP_N, km_summary, launchpad_of, load_lifecycles

log = logging.getLogger("halflife.report")


def iso_week(ts: int) -> str:
    y, w, _ = datetime.fromtimestamp(ts, tz=timezone.utc).isocalendar()
    return f"{y}-W{w:02d}"


def week_bounds(week: str) -> tuple[int, int]:
    y, w = week.split("-W")
    start = datetime.fromisocalendar(int(y), int(w), 1).replace(tzinfo=timezone.utc)
    return int(start.timestamp()), int((start + timedelta(days=7)).timestamp())


def pct(x: float | None) -> str:
    return "n/a" if x is None else f"{x * 100:.0f}%"


def _s(g: dict, day: str) -> float | None:
    return None if g.get("insufficient") else (g.get("s_at") or {}).get(day)


def collected_from(conn, cohort_start: int) -> int:
    """Start of the creation-time range actually covered: never claim hours that weren't collected."""
    oldest = conn.execute("SELECT MIN(created_ts) FROM pools WHERE source='megafilter'").fetchone()[0] or 0
    return max(cohort_start, oldest)


def census_for(conn, start: int, end: int, cohort_start: int) -> dict:
    lo, hi = max(start, collected_from(conn, cohort_start)), min(end, int(db.get_meta(conn, "hwm_created_ts", "0") or 0))
    if hi <= lo:
        return {"tokens": 0, "launchpads": [], "hours_covered": 0}
    rows = conn.execute(
        "SELECT first_dex_id, (birth_ts/3600)*3600 h, COUNT(*) FROM tokens WHERE birth_ts >= ? AND birth_ts < ?"
        " AND cohort_status != 'pre_cohort' GROUP BY 1, 2", (lo, hi)).fetchall()
    rows = [r for r in rows if is_launchpad_dex(r[0])]
    by_lp: dict[str, int] = {}
    by_hour: dict[int, int] = {}
    for dex, h, n in rows:
        by_lp[launchpad_of(dex)] = by_lp.get(launchpad_of(dex), 0) + n
        by_hour[h] = by_hour.get(h, 0) + n
    total = sum(by_lp.values())
    peak = max(by_hour.items(), key=lambda kv: kv[1]) if by_hour else None
    return {
        "tokens": total,
        "hours_covered": round((hi - lo) / 3600, 1),
        "launchpads": [{"launchpad": k, "tokens": v, "share": v / total} for k, v in sorted(by_lp.items(), key=lambda kv: -kv[1])],
        "peak_hour": {"t": datetime.fromtimestamp(peak[0], tz=timezone.utc).isoformat().replace("+00:00", "Z"), "tokens": peak[1]} if peak else None,
    }


def build_reports(conn, death_volume_usd: float | None = None) -> list[dict]:
    death_volume_usd = death_volume_usd or config.LifecycleConfig().death_volume_usd
    cohort_start = int(db.get_meta(conn, "cohort_start_ts", "0") or 0)
    hwm = int(db.get_meta(conn, "hwm_created_ts", "0") or 0)
    if not cohort_start or not hwm:
        return []
    df = load_lifecycles(conn, death_volume_usd)
    if not df.empty:
        df["week"] = df["birth_ts"].map(iso_week)
    weeks, t = [], cohort_start
    while t < hwm:
        w = iso_week(t)
        if w not in weeks:
            weeks.append(w)
        t += 86400
    if iso_week(hwm) not in weeks:
        weeks.append(iso_week(hwm))

    reports, prev = [], None
    for w in weeks:
        start, end = week_bounds(w)
        cen = census_for(conn, start, end, cohort_start)
        sub = df[df["week"] == w] if not df.empty else pd.DataFrame()
        if len(sub) and sub["event"].sum() > 0:
            overall = km_summary(sub, f"Week {w}")
            by_lp = [km_summary(g, lp) for lp, g in sub.groupby("launchpad")]
        else:  # no confirmed deaths yet: every curve would be a trivial 100%
            overall, by_lp = {"label": w, "n": int(len(sub)), "events": 0, "insufficient": True}, []
        rep = {
            "week": w,
            "from": datetime.fromtimestamp(start, tz=timezone.utc).date().isoformat(),
            "to": (datetime.fromtimestamp(end, tz=timezone.utc).date() - timedelta(days=1)).isoformat(),
            "complete": end <= hwm,
            "death_volume_usd": death_volume_usd,
            "census": cen,
            "mortality": {k: overall.get(k) for k in ("n", "events", "insufficient", "s_at", "median_days", "max_followup_days")},
            "by_launchpad": [{k: g.get(k) for k in ("label", "n", "events", "insufficient", "s_at", "median_days")} for g in by_lp],
        }
        rep["changes"] = changes(rep, prev)
        rep["markdown"] = to_markdown(rep)
        reports.append(rep)
        prev = rep
    return reports


def changes(cur: dict, prev: dict | None) -> list[str]:
    """Week-on-week changes, stated only when both weeks have enough tokens."""
    if not prev:
        return []
    out = []
    a, b = _s(prev["mortality"], "1"), _s(cur["mortality"], "1")
    if a is not None and b is not None:
        out.append(f"Day-1 mortality {'rose' if b < a else 'fell' if b > a else 'held'} from {pct(1 - a)} to {pct(1 - b)}.")
    pc, cc = prev["census"], cur["census"]
    if pc["tokens"] and cc["tokens"] and pc["hours_covered"] and cc["hours_covered"]:
        r0, r1 = pc["tokens"] / pc["hours_covered"], cc["tokens"] / cc["hours_covered"]
        out.append(f"Launch rate went from {r0 * 24:,.0f} to {r1 * 24:,.0f} tokens a day ({(r1 / r0 - 1) * 100:+.0f}%).")
    prev_lp = {g["label"]: g for g in prev["by_launchpad"]}
    moves = []
    for g in cur["by_launchpad"]:
        p = prev_lp.get(g["label"])
        if p and _s(g, "1") is not None and _s(p, "1") is not None:
            moves.append((abs(_s(g, "1") - _s(p, "1")), g["label"], 1 - _s(p, "1"), 1 - _s(g, "1")))
    if moves:
        _, lp, x, y = max(moves)
        out.append(f"Biggest launchpad move: {lp}, day-1 mortality {pct(x)} → {pct(y)}.")
    return out


def to_markdown(r: dict) -> str:
    m, c = r["mortality"], r["census"]
    lines = [f"# halflife weekly: {r['week']} ({r['from']} to {r['to']})", ""]
    if not r["complete"]:
        lines += ["_Week in progress: numbers will change._", ""]
    lines += ["## The cohort", ""]
    if c["tokens"]:
        lines.append(f"- **{c['tokens']:,}** tokens launched on Solana launchpads ({c['hours_covered']:.0f} hours observed).")
        if c["launchpads"]:
            top = c["launchpads"][0]
            lines.append(f"- {top['launchpad']} launched {pct(top['share'])} of them.")
        if c.get("peak_hour"):
            lines.append(f"- Busiest hour: {c['peak_hour']['t'][:16].replace('T', ' ')} UTC with {c['peak_hour']['tokens']:,} launches.")
    else:
        lines.append("- No launches observed in the collected window.")
    lines += ["", f"## Mortality (death = daily volume under ${r['death_volume_usd']:,.0f} for 3 days)", ""]
    if m.get("insufficient") or not m.get("n"):
        if m.get("n") and not m.get("events"):
            lines.append(f"- {m['n']:,} tokens are being followed; none has a confirmed death yet (a death needs 3 full days of low volume).")
        else:
            lines.append(f"- Not enough followed tokens with observable outcomes yet (n={m.get('n') or 0}; minimum {MIN_GROUP_N}).")
    else:
        s1, s7 = _s(m, "1"), _s(m, "7")
        lines.append(f"- Followed sample: {m['n']:,} tokens, {m['events']:,} confirmed deaths, up to {m['max_followup_days']} days of follow-up.")
        if s1 is not None:
            lines.append(f"- Dead by day 1: **{pct(1 - s1)}**.")
        if s7 is not None:
            lines.append(f"- Dead by day 7: **{pct(1 - s7)}**.")
        lines.append(f"- Median lifespan: {'not reached' if m.get('median_days') is None else str(m['median_days']) + ' days'}.")
        rows = [g for g in r["by_launchpad"] if not g.get("insufficient")]
        if rows:
            lines += ["", "| Launchpad | Followed | Dead by day 1 | Dead by day 7 |", "|---|---:|---:|---:|"]
            for g in rows:
                s1g, s7g = _s(g, "1"), _s(g, "7")
                lines.append(f"| {g['label']} | {g['n']:,} | {pct(None if s1g is None else 1 - s1g)} | {pct(None if s7g is None else 1 - s7g)} |")
    if r["changes"]:
        lines += ["", "## What changed", ""] + [f"- {x}" for x in r["changes"]]
    lines += ["", "---", "Survival estimates are Kaplan-Meier, censoring-aware and weighted for sampling. Data from CoinGecko (https://www.coingecko.com/en/api)."]
    return "\n".join(lines)


def write_reports(conn) -> list[dict]:
    out = config.PUBLIC_DIR / "reports"
    out.mkdir(parents=True, exist_ok=True)
    reps = build_reports(conn)
    for r in reps:
        (out / f"{r['week']}.json").write_text(json.dumps(r, indent=1))
        (out / f"{r['week']}.md").write_text(r["markdown"] + "\n")
    index = [{"week": r["week"], "from": r["from"], "to": r["to"], "complete": r["complete"],
              "tokens": r["census"]["tokens"], "followed": r["mortality"].get("n") or 0} for r in reps]
    (out / "index.json").write_text(json.dumps(sorted(index, key=lambda x: x["week"], reverse=True), indent=1))
    return reps


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    for r in write_reports(db.connect()):
        print(r["markdown"], "\n")
