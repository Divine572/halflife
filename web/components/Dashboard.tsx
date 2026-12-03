"use client";

import { useMemo, useState, type ReactNode } from "react";
import type { Census, GroupSummary, Meta, SurvivalResult } from "@/lib/data";
import { colorFor, days, OVERALL_COLOR, pct, usd } from "@/lib/format";
import { Attribution, ChartFrame, LockedState } from "./ChartFrame";
import { BirthsChart, LaunchpadLeaderboard } from "./census";
import { HazardChart, Legend, SurvivalChart, type Series } from "./charts";

const WEEK_COLORS = ["#338ced", "#e76624", "#00a888", "#d28e05", "#e24d8b", "#0aac23", "#9887ef", "#eb6263"];

const fmtDay = (iso: string) => new Date(iso + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

type Props = {
  meta: Meta | null;
  results: Record<number, SurvivalResult | null>;
  census: Census | null;
  unlockDate: string | null;
};

export function Dashboard({ meta, results, census, unlockDate }: Props) {
  const thresholds = Object.keys(results).map(Number).sort((a, b) => a - b);
  const [threshold, setThreshold] = useState(meta?.definitions.death_volume_usd ?? 1000);
  const res = results[threshold];
  const overall = res?.overall && !res.overall.insufficient ? res.overall : null;
  const launchpads = useMemo(() => (res?.by_launchpad ?? []).filter((g) => !g.insufficient), [res]);
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const lpSeries: Series[] = useMemo(
    () =>
      launchpads
        .filter((g) => !hidden.has(g.label))
        .map((g) => ({ key: `lp_${g.label}`, label: g.label, color: colorFor(g.label), group: g })),
    [launchpads, hidden],
  );
  const weeks = (res?.by_week ?? []).filter((g) => !g.insufficient);
  const s1 = overall?.s_at?.["1"];
  const s7 = overall?.s_at?.["7"];
  const pumpShare = census?.launchpads.find((l) => l.launchpad === "pump.fun")?.share;

  const locked = (
    <LockedState
      title={unlockDate ? `Survival curves unlock ${fmtDay(unlockDate)}` : "Waiting for data"}
      progress={unlockDate && meta?.collection.cohort_start ? followupProgress(meta, unlockDate) : undefined}
    >
      A death is only confirmed after {meta?.definitions.death_days ?? 3} full days of low volume. The cohort began{" "}
      {meta?.collection.cohort_start ? fmtDay(meta.collection.cohort_start.slice(0, 10)) : "recently"}, so no token is old enough yet for a confirmed death.
      Nothing is estimated before then.
    </LockedState>
  );

  const thresholdControl = (
    <Segmented
      label="Death threshold"
      options={thresholds.map((t) => ({ value: t, label: usd(t) }))}
      value={threshold}
      onChange={setThreshold}
    />
  );

  return (
    <div className="space-y-12">
      {/* KPI strip */}
      <section className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line lg:grid-cols-4">
        <Kpi
          label="Median lifespan"
          value={overall ? days(overall.median_days ?? null) : null}
          hint={overall ? `${threshold === 1000 ? "" : `${usd(threshold)} threshold · `}n=${overall.n.toLocaleString()}` : unlockDate ? `Unlocks ${fmtDay(unlockDate)}` : undefined}
          accent
        />
        <Kpi label="Dead within 7 days" value={s7 != null ? pct(1 - s7) : null} hint={s1 != null ? `${pct(1 - s1)} dead by day 1` : unlockDate ? `Unlocks ${fmtDay(unlockDate)}` : undefined} />
        <Kpi
          label="New launchpad tokens / day"
          value={census?.tokens_per_day ? census.tokens_per_day.toLocaleString() : null}
          hint={census?.hours_covered ? `Average over the last ${census.hours_covered}h` : undefined}
        />
        <Kpi label="Launched on pump.fun" value={pumpShare != null ? pct(pumpShare) : null} hint={census?.tokens ? `of ${census.tokens.toLocaleString()} tokens counted` : undefined} />
      </section>

      {/* Mortality */}
      <Section title="Mortality" subtitle="Kaplan-Meier survival by launchpad, censoring-aware." action={thresholdControl}>
        {overall ? (
          <>
            <ChartFrame
              eyebrow="Survival curve"
              takeaway={s7 != null ? `${pct(1 - s7)} of new Solana tokens are dead within a week of launch.` : `Survival so far, ${overall.max_followup_days} days of follow-up.`}
              note={`${overall.n.toLocaleString()} sampled tokens · ${overall.events.toLocaleString()} deaths · band = 95% CI`}
            >
              <SurvivalChart series={[{ key: "all", label: "All tokens", color: OVERALL_COLOR, group: overall }, ...lpSeries]} height={360} />
              <div className="mt-4 flex flex-wrap gap-2">
                {launchpads.map((g) => {
                  const off = hidden.has(g.label);
                  return (
                    <button
                      key={g.label}
                      aria-pressed={!off}
                      onClick={() =>
                        setHidden((h) => {
                          const n = new Set(h);
                          if (off) n.delete(g.label);
                          else n.add(g.label);
                          return n;
                        })
                      }
                      className={`flex items-center gap-2 rounded-full border px-3 py-1 text-xs transition-colors ${off ? "border-line text-ink-3" : "border-line-strong bg-white/[0.03] text-ink"}`}
                    >
                      <span className="h-2 w-2 rounded-full" style={{ background: off ? "#2a2f35" : colorFor(g.label) }} />
                      {g.label}
                      <span className="num text-ink-3">{g.n.toLocaleString()}</span>
                    </button>
                  );
                })}
              </div>
            </ChartFrame>
            <div className="grid gap-6 lg:grid-cols-2">
              <ChartFrame eyebrow="Daily hazard" takeaway={hazardTakeaway(overall)} note="Share of tokens alive at the start of a day that die that day">
                {overall.hazard?.length ? <HazardChart group={overall} color="#338ced" /> : <LockedState title="Not enough tokens at risk yet">Hazard needs at least {meta?.definitions.min_group_n ?? 30} tokens at risk per day.</LockedState>}
              </ChartFrame>
              <ChartFrame eyebrow="Launch-week cohorts" takeaway={weeks.length > 1 ? cohortTakeaway(weeks) : null} note="Is it getting better or worse?">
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
            </div>
          </>
        ) : (
          <div className="card grid gap-0 overflow-hidden lg:grid-cols-5">
            <div className="p-2 lg:col-span-3">{locked}</div>
            <div className="flex flex-col justify-center gap-5 border-t border-line p-6 lg:col-span-2 lg:border-l lg:border-t-0">
              <div className="text-[11px] font-medium uppercase tracking-[0.12em] text-ink-3">Unlocks with the first deaths</div>
              {[
                ["Survival curves", "Share of tokens still alive by day, per launchpad, with 95% bands."],
                ["Daily hazard", "Which day after launch a token is most likely to die."],
                ["Launch-week cohorts", "Whether launches are getting healthier or worse over time."],
                ["Token lookup", "Paste an address and get a survival estimate for tokens like it."],
              ].map(([t, d]) => (
                <div key={t} className="flex gap-3">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand/70" />
                  <div>
                    <div className="text-sm text-ink">{t}</div>
                    <div className="text-xs leading-relaxed text-ink-2">{d}</div>
                  </div>
                </div>
              ))}
              <div className="border-t border-line pt-3 text-xs text-ink-3">
                <Attribution />
              </div>
            </div>
          </div>
        )}
      </Section>

      {/* Census */}
      <Section title="Launch census" subtitle="Every new token born on a Solana launchpad bonding curve, counted as it launches.">
        {census && census.hours.length ? (
          <div className="grid gap-6 lg:grid-cols-5">
            <ChartFrame
              className="lg:col-span-3"
              eyebrow="New tokens per hour, by launchpad"
              takeaway={censusTakeaway(census)}
              note={`${census.hours_covered}h of complete hours · times in UTC`}
            >
              <BirthsChart census={census} />
              <Legend shape="square" series={census.groups.map((g) => ({ label: g, color: colorFor(g) }))} />
            </ChartFrame>
            <ChartFrame className="lg:col-span-2" eyebrow="Launchpad share" takeaway={leaderTakeaway(census)} note="Share of new tokens by first pool">
              <LaunchpadLeaderboard census={census} />
            </ChartFrame>
          </div>
        ) : (
          <LockedState title="No census data yet">Run the collector to start counting launches.</LockedState>
        )}
      </Section>
    </div>
  );
}

function followupProgress(meta: Meta, unlockDate: string) {
  const start = new Date(meta.collection.cohort_start!.slice(0, 10) + "T00:00:00Z").getTime();
  const end = new Date(unlockDate + "T00:00:00Z").getTime();
  const now = new Date(meta.generated_at).getTime();
  const v = Math.max(0, Math.min(1, (now - start) / (end - start)));
  return { value: v, label: `${Math.round(v * 100)}% of the first follow-up window elapsed` };
}

function hazardTakeaway(g: GroupSummary | null): string | null {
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

function censusTakeaway(c: Census): string | null {
  if (!c.hours.length) return null;
  const totals = c.hours.map((h) => c.groups.reduce((a, g) => a + (Number(h[g]) || 0), 0));
  const peak = Math.max(...totals);
  const avg = totals.reduce((a, b) => a + b, 0) / totals.length;
  return `About ${Math.round(avg).toLocaleString()} new tokens launch every hour, peaking at ${peak.toLocaleString()}.`;
}

function leaderTakeaway(c: Census): string | null {
  const [first, second] = c.launchpads;
  if (!first) return null;
  return second
    ? `${first.launchpad} launches ${Math.round(first.share / second.share)}× more tokens than ${second.launchpad}, the runner-up.`
    : `${first.launchpad} launches every token counted.`;
}

function Section({ title, subtitle, action, children }: { title: string; subtitle: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
          <p className="mt-1 text-sm text-ink-2">{subtitle}</p>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function Kpi({ label, value, hint, accent }: { label: string; value: string | null; hint?: string; accent?: boolean }) {
  return (
    <div className="relative bg-surface p-5 sm:p-6">
      {accent && <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-brand/0 via-brand/60 to-brand-2/0" />}
      <div className="text-xs text-ink-2">{label}</div>
      <div className={`num mt-3 text-3xl font-medium sm:text-[40px] sm:leading-none ${value ? "text-ink" : "text-ink-3"}`}>{value ?? "-"}</div>
      <div className="mt-2.5 h-4 text-xs text-ink-3">{hint}</div>
    </div>
  );
}

function Segmented<T extends number | string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="flex items-center gap-3">
      <span className="text-xs text-ink-2">{label}</span>
      <div role="radiogroup" aria-label={label} className="flex rounded-lg border border-line bg-surface p-0.5">
        {options.map((o) => (
          <button
            key={String(o.value)}
            role="radio"
            aria-checked={o.value === value}
            onClick={() => onChange(o.value)}
            className={`num rounded-md px-3 py-1 text-xs transition-colors ${o.value === value ? "bg-white/[0.09] text-ink shadow-sm" : "text-ink-2 hover:text-ink"}`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}
