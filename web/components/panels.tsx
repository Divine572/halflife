"use client";

import { useMemo, useState } from "react";
import { bucketNote } from "@/lib/census";
import type { Census, GroupSummary, Meta } from "@/lib/data";
import { colorFor, fmtDay, OVERALL_COLOR, pct } from "@/lib/format";

export { fmtDay };
import { ChartFrame, LockedState } from "./ChartFrame";
import { LaunchpadLogo } from "./LaunchpadLogo";
import { BirthsChart, LaunchpadLeaderboard } from "./census";
import { HazardChart, lastDay, Legend, SurvivalChart, type Series } from "./charts";

const WEEK_COLORS = ["#338ced", "#e76624", "#00a888", "#d28e05", "#e24d8b", "#0aac23", "#9887ef", "#eb6263"];


/** One chart = one panel = one embed. Each panel owns its takeaway, built only from the data. */

export function SurvivalPanel({
  overall,
  groups,
  embed,
  height = 360,
  compareLabel = "All tokens",
  takeaway,
}: {
  overall: GroupSummary;
  groups: GroupSummary[];
  embed?: string;
  height?: number;
  compareLabel?: string;
  /** Plain text from a server component (functions can't cross into a client component). */
  takeaway?: string | null;
}) {
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const series: Series[] = useMemo(
    () => [
      { key: "all", label: compareLabel, color: OVERALL_COLOR, group: overall },
      ...groups.filter((g) => !hidden.has(g.label)).map((g) => ({ key: `lp_${g.label}`, label: g.label, color: colorFor(g.label), group: g, logo: true })),
    ],
    [overall, groups, hidden, compareLabel],
  );
  return (
    <ChartFrame
      eyebrow="Survival curve"
      takeaway={takeaway !== undefined ? takeaway : survivalTakeaway(overall)}
      note={`${overall.n.toLocaleString()} sampled tokens · ${overall.events.toLocaleString()} deaths${groups.length === 0 ? " · band = 95% CI" : ""}`}
      embed={embed}
    >
      <SurvivalChart series={series} height={height} />
      {groups.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {groups.map((g) => {
            const pending = lastDay(g) <= 0;
            const off = pending || hidden.has(g.label);
            return (
              <button
                key={g.label}
                aria-pressed={!off}
                disabled={pending}
                title={pending ? "Too few tokens are old enough yet for a reliable curve" : undefined}
                onClick={() =>
                  setHidden((h) => {
                    const n = new Set(h);
                    if (off) n.delete(g.label);
                    else n.add(g.label);
                    return n;
                  })
                }
                className={`flex items-center gap-2 rounded-full border px-3 py-1 text-xs transition-colors disabled:cursor-default ${off ? "border-line text-ink-3" : "border-line-strong bg-white/[0.03] text-ink"}`}
              >
                <span className="h-2 w-2 rounded-full" style={{ background: off ? "#2a2f35" : colorFor(g.label) }} />
                <span className={off ? "opacity-40 grayscale" : ""}>
                  <LaunchpadLogo label={g.label} size={16} />
                </span>
                {g.label}
                <span className="num text-ink-3">{pending ? "too few yet" : g.n.toLocaleString()}</span>
              </button>
            );
          })}
        </div>
      )}
    </ChartFrame>
  );
}

export function HazardPanel({ group, embed, minN = 30 }: { group: GroupSummary; embed?: string; minN?: number }) {
  return (
    <ChartFrame eyebrow="Daily hazard" takeaway={hazardTakeaway(group)} note="Share of tokens alive at the start of a day that die that day" embed={embed}>
      {group.hazard?.some((p) => p.t >= 1) ? (
        <HazardChart group={group} color={group.label === "All tokens" ? "#338ced" : colorFor(group.label)} />
      ) : (
        <LockedState title="Not enough tokens at risk yet">Hazard needs at least {minN} tokens at risk per day.</LockedState>
      )}
    </ChartFrame>
  );
}

export function CohortPanel({ weeks, embed }: { weeks: GroupSummary[]; embed?: string }) {
  return (
    <ChartFrame eyebrow="Launch-week cohorts" takeaway={weeks.length > 1 ? cohortTakeaway(weeks) : null} note="Is it getting better or worse?" embed={embed}>
      {weeks.length ? (
        <>
          <SurvivalChart
            series={weeks.map((g, i) => ({ key: `wk_${g.label}`, label: `Week of ${g.label}`, color: WEEK_COLORS[i % 8], group: g }))}
            height={260}
          />
          <Legend series={weeks.map((g, i) => ({ label: `Week of ${g.label}`, color: WEEK_COLORS[i % 8], n: g.n }))} />
        </>
      ) : (
        <LockedState title="One cohort so far">A second launch week is needed for comparison.</LockedState>
      )}
    </ChartFrame>
  );
}

export function BirthsPanel({ census, embed, className }: { census: Census; embed?: string; className?: string }) {
  return (
    <ChartFrame
      className={className}
      eyebrow="New tokens per hour, by launchpad"
      takeaway={censusTakeaway(census)}
      note={censusNote(census)}
      embed={embed}
    >
      <BirthsChart census={census} />
      <Legend shape="square" logos series={census.groups.map((g) => ({ label: g, color: colorFor(g) }))} />
    </ChartFrame>
  );
}

export function SharePanel({ census, embed, className }: { census: Census; embed?: string; className?: string }) {
  return (
    <ChartFrame className={className} eyebrow="Launchpad share" takeaway={leaderTakeaway(census)} note="Share of new tokens by first pool" embed={embed}>
      <LaunchpadLeaderboard census={census} />
    </ChartFrame>
  );
}

export function SurvivalLocked({ meta, unlockDate }: { meta: Meta | null; unlockDate: string | null }) {
  return (
    <LockedState
      title={unlockDate ? `Survival curves unlock ${fmtDay(unlockDate)}` : "Waiting for data"}
      progress={unlockDate && meta?.collection.cohort_start ? followupProgress(meta, unlockDate) : undefined}
    >
      A death is only confirmed after {meta?.definitions.death_days ?? 3} full days of low volume. The cohort began{" "}
      {meta?.collection.cohort_start ? fmtDay(meta.collection.cohort_start) : "recently"}, so no token is old enough yet for a confirmed death.
      Nothing is estimated before then.
    </LockedState>
  );
}

function followupProgress(meta: Meta, unlockDate: string) {
  const start = new Date(meta.collection.cohort_start!.slice(0, 10) + "T00:00:00Z").getTime();
  const end = new Date(unlockDate + "T00:00:00Z").getTime();
  const now = new Date(meta.generated_at).getTime();
  const v = Math.max(0, Math.min(1, (now - start) / (end - start)));
  return { value: v, label: `${Math.round(v * 100)}% of the first follow-up window elapsed` };
}

export function survivalTakeaway(g: GroupSummary): string | null {
  const s7 = g.s_at?.["7"];
  const s1 = g.s_at?.["1"];
  if (s7 != null) return `${pct(1 - s7)} of new Solana tokens are dead within a week of launch.`;
  if (s1 != null) return `${pct(1 - s1)} of new Solana tokens are dead by day 1. Day 7 isn't observable yet.`;
  return `Survival so far, ${g.max_followup_days} days of follow-up.`;
}

export function hazardTakeaway(g: GroupSummary | null): string | null {
  const hz = (g?.hazard ?? []).filter((p) => p.t >= 1 && p.h !== null);
  if (!hz.length) return null;
  const peak = hz.reduce((a, b) => ((b.h ?? 0) > (a.h ?? 0) ? b : a));
  return `Risk peaks on day ${peak.t}: ${pct(peak.h)} of tokens alive that morning die that day.`;
}

function cohortTakeaway(weeks: GroupSummary[]): string | null {
  const w = weeks.filter((x) => x.s_at?.["1"] != null);
  if (w.length < 2) return null;
  const a = 1 - (w[0].s_at!["1"] as number);
  const b = 1 - (w[w.length - 1].s_at!["1"] as number);
  return `Day-1 mortality: ${pct(a)} for the week of ${w[0].label}, ${pct(b)} for the week of ${w[w.length - 1].label}.`;
}

function censusNote(c: Census): string {
  const b = bucketNote(c.hours.length);
  const per = b ? ` · ${b}` : "";
  return `${c.hours_covered}h of complete hours${per} · times in UTC`;
}

function censusTakeaway(c: Census): string | null {
  if (!c.hours.length) return null;
  const totals = c.hours.map((h) => c.groups.reduce((a, g) => a + (Number(h[g]) || 0), 0));
  const peak = Math.max(...totals);
  const avg = totals.reduce((a, b) => a + b, 0) / totals.length;
  return `About ${Math.round(avg).toLocaleString()} new tokens launch every hour. The busiest single hour had ${peak.toLocaleString()}.`;
}

function leaderTakeaway(c: Census): string | null {
  const [first, second] = c.launchpads;
  if (!first) return null;
  return second
    ? `${first.launchpad} launches ${Math.round(first.share / second.share)}× more tokens than ${second.launchpad}, the runner-up.`
    : `${first.launchpad} launches every token counted.`;
}
