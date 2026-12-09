import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ChartFrame, LockedState } from "@/components/ChartFrame";
import { BirthsChart } from "@/components/census";
import { HazardPanel, SurvivalLocked, SurvivalPanel } from "@/components/panels";
import { firstDeathObservable, getCensus, getMeta, getSurvival, type Census, type GroupSummary } from "@/lib/data";
import { bucketNote } from "@/lib/census";
import { medianText, pct, pEq } from "@/lib/format";
import { launchpadIndex } from "@/lib/launchpads";
import { LaunchpadLogo } from "@/components/LaunchpadLogo";

export function generateStaticParams() {
  const meta = getMeta();
  return launchpadIndex(getCensus(), getSurvival(meta?.definitions.death_volume_usd ?? 1000)).map((r) => ({ id: r.slug }));
}

export default function LaunchpadPage({ params }: PageProps<"/launchpads/[id]">) {
  return (
    <Suspense fallback={<div className="card h-96 animate-pulse" />}>
      <Launchpad params={params} />
    </Suspense>
  );
}

async function Launchpad({ params }: Pick<PageProps<"/launchpads/[id]">, "params">) {
  const { id } = await params;
  const meta = getMeta();
  const census = getCensus();
  const survival = getSurvival(meta?.definitions.death_volume_usd ?? 1000);
  const all = launchpadIndex(census, survival);
  const entry = all.find((r) => r.slug === id);
  if (!entry) notFound();

  const group = entry.survival && !entry.survival.insufficient ? entry.survival : null;
  const overall = survival?.overall && !survival.overall.insufficient ? survival.overall : null;
  const isReference = survival?.logrank?.available && survival.logrank.reference === entry.label;
  const lr = survival?.logrank?.available && !isReference ? survival.logrank.pairwise.find((p) => p.b === entry.label) ?? null : null;
  const ownCensus: Census | null =
    census && census.hours.length ? { ...census, groups: [entry.label], hours: census.hours.map((h) => ({ t: h.t, [entry.label]: Number(h[entry.label] ?? 0) })) } : null;
  const inCensusGroups = census?.groups.includes(entry.label);

  return (
    <div className="space-y-10">
      <header className="space-y-4">
        <Link href="/launchpads" className="text-xs text-ink-2 hover:text-ink">← All launchpads</Link>
        <div className="flex flex-wrap items-center gap-3">
          <LaunchpadLogo label={entry.label} size={40} />
          <h1 className="text-4xl font-semibold tracking-[-0.035em]">{entry.label}</h1>
        </div>
        {entry.census && (
          <p className="text-ink-2">
            <span className="num text-ink">{entry.census.per_day?.toLocaleString() ?? "-"}</span> new tokens a day ·{" "}
            <span className="num text-ink">{pct(entry.census.share, entry.census.share < 0.01 ? 1 : 0)}</span> of all Solana launchpad launches
          </p>
        )}
      </header>

      <section className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line lg:grid-cols-4">
        <Stat label="Median lifespan" value={medianText(group)} />
        <Stat label="Dead by day 1" value={group?.s_at?.["1"] != null ? pct(1 - group.s_at["1"]!) : null} />
        <Stat label="Dead by day 7" value={group?.s_at?.["7"] != null ? pct(1 - group.s_at["7"]!) : null} />
        <Stat label="Tokens followed" value={(entry.survival?.n ?? 0).toLocaleString()} />
      </section>

      {group && overall ? (
        <>
          <SurvivalPanel
            overall={overall}
            groups={[group]}
            embed={undefined}
            takeaway={vsAllTakeaway(group, overall, entry.label)}
          />
          <div className="grid gap-6 lg:grid-cols-2">
            <HazardPanel group={group} minN={meta?.definitions.min_group_n} />
            <ChartFrame eyebrow="Is the difference real?" takeaway={isReference ? "This is the reference launchpad." : lr ? (lr.p < 0.05 ? "Yes: the survival difference against the largest launchpad is statistically significant." : "Not detectably: the curves can't be told apart at this sample size.") : "Not testable yet."}>
              <div className="space-y-2 text-sm text-ink-2">
                {lr ? (
                  <p>
                    Log-rank test, {lr.a} vs {lr.b}: χ² = <span className="num text-ink">{lr.statistic.toFixed(2)}</span>,{" "}
                    <span className="num text-ink">{pEq(lr.p)}</span>.
                  </p>
                ) : isReference ? (
                  <p>{entry.label} is the largest launchpad, so every other launchpad is tested against it. See their pages, or the methodology page for all results.</p>
                ) : (
                  <p>Needs at least {meta?.definitions.min_group_n ?? 30} followed tokens in this and the reference launchpad, and at least 10 confirmed deaths.</p>
                )}
                <p className="text-xs text-ink-3">Compares real token counts. See the methodology page for details.</p>
              </div>
            </ChartFrame>
          </div>
        </>
      ) : (
        <div className="card p-2">
          {entry.survival && entry.survival.n < (meta?.definitions.min_group_n ?? 30) && overall ? (
            <LockedState title="Too few followed tokens for a reliable curve">
              {entry.survival.n} followed so far; estimates start at {meta?.definitions.min_group_n ?? 30}. The sample grows every hour.
            </LockedState>
          ) : (
            <SurvivalLocked meta={meta} unlockDate={firstDeathObservable(meta)} />
          )}
        </div>
      )}

      {ownCensus && inCensusGroups && (
        <ChartFrame eyebrow={`${entry.label} launches per hour`} takeaway={hourlyTakeaway(ownCensus, entry.label)} note={["Every token born on this launchpad", bucketNote(ownCensus.hours.length), "UTC"].filter(Boolean).join(" · ")}>
          <BirthsChart census={ownCensus} height={220} />
        </ChartFrame>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="bg-surface p-5 sm:p-6">
      <div className="text-xs text-ink-2">{label}</div>
      <div className={`num mt-3 text-3xl font-medium ${value ? "text-ink" : "text-ink-3"}`}>{value ?? "-"}</div>
    </div>
  );
}

function hourlyTakeaway(c: Census | null, label: string): string | null {
  const v = c?.hours.map((h) => Number(h[label] ?? 0)) ?? [];
  if (v.length < 6 || !v.some((x) => x > 0)) return null;
  const peakIdx = v.indexOf(Math.max(...v));
  const lowIdx = v.indexOf(Math.min(...v));
  const hr = (i: number) =>
    new Date(c!.hours[i].t).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
  return `Busiest hour: ${hr(peakIdx)} UTC, with ${v[peakIdx].toLocaleString()} launches. Quietest: ${hr(lowIdx)} UTC, with ${v[lowIdx].toLocaleString()}.`;
}

function vsAllTakeaway(group: GroupSummary, overall: GroupSummary, label: string): string | null {
  const a = group.s_at?.["7"] ?? group.s_at?.["1"];
  const b = overall.s_at?.["7"] ?? overall.s_at?.["1"];
  const d = group.s_at?.["7"] != null ? 7 : 1;
  if (a == null && b != null) return `Too few ${label} tokens are old enough yet for a reliable curve. The grey line shows all launches.`;
  if (a == null || b == null) return null;
  const diff = 1 - a - (1 - b);
  return `${pct(1 - a)} of ${label} tokens are dead by day ${d}, ${Math.abs(diff) < 0.01 ? "in line with" : `${pct(Math.abs(diff))} ${diff > 0 ? "more" : "fewer"} than`} all launches.`;
}
