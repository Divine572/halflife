"use client";

import { useMemo, useState, type ReactNode } from "react";
import type { Census, Meta, SurvivalResult } from "@/lib/data";
import { days, pct, usd } from "@/lib/format";
import { Attribution, LockedState } from "./ChartFrame";
import { BirthsPanel, CohortPanel, fmtDay, HazardPanel, SharePanel, SurvivalLocked, SurvivalPanel } from "./panels";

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
  const weeks = (res?.by_week ?? []).filter((g) => !g.insufficient);
  const s1 = overall?.s_at?.["1"];
  const s7 = overall?.s_at?.["7"];
  const pumpShare = census?.launchpads.find((l) => l.launchpad === "pump.fun")?.share;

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
            <SurvivalPanel key={threshold} overall={overall} groups={launchpads} embed={`/embed/survival?threshold=${threshold}`} />
            <div className="grid gap-6 lg:grid-cols-2">
              <HazardPanel group={overall} embed={`/embed/hazard?threshold=${threshold}`} minN={meta?.definitions.min_group_n} />
              <CohortPanel weeks={weeks} embed={`/embed/cohorts?threshold=${threshold}`} />
            </div>
          </>
        ) : (
          <div className="card grid gap-0 overflow-hidden lg:grid-cols-5">
            <div className="p-2 lg:col-span-3">
              <SurvivalLocked meta={meta} unlockDate={unlockDate} />
            </div>
            <div className="flex flex-col justify-center gap-5 border-t border-line p-6 lg:col-span-2 lg:border-l lg:border-t-0">
              <div className="text-[11px] font-medium uppercase tracking-[0.12em] text-ink-3">Unlocks with the first deaths</div>
              {[
                ["Survival curves", "Share of tokens still alive by day, per launchpad, with 95% bands."],
                ["Daily hazard", "Which day after launch a token is most likely to die."],
                ["Launch-week cohorts", "Whether launches are getting healthier or worse over time."],
                ["Personalised lookup", "Survival estimates for any token from its launch profile."],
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
            <BirthsPanel className="lg:col-span-3" census={census} embed="/embed/births" />
            <SharePanel className="lg:col-span-2" census={census} embed="/embed/share" />
          </div>
        ) : (
          <LockedState title="No census data yet">Run the collector to start counting launches.</LockedState>
        )}
      </Section>
    </div>
  );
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
