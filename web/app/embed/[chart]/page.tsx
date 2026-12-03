import { notFound } from "next/navigation";
import { Suspense } from "react";
import { LockedState } from "@/components/ChartFrame";
import { BirthsPanel, CohortPanel, HazardPanel, SharePanel, SurvivalLocked, SurvivalPanel } from "@/components/panels";
import { firstDeathObservable, getCensus, getMeta, getSurvival } from "@/lib/data";

const CHARTS = ["survival", "hazard", "cohorts", "births", "share"] as const;
type Chart = (typeof CHARTS)[number];

export function generateStaticParams() {
  return CHARTS.map((chart) => ({ chart }));
}

export default function EmbedPage({ params, searchParams }: PageProps<"/embed/[chart]">) {
  return (
    <Suspense fallback={<div className="card h-96 animate-pulse" />}>
      <Embed params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Embed({ params, searchParams }: Pick<PageProps<"/embed/[chart]">, "params" | "searchParams">) {
  const { chart } = await params;
  if (!CHARTS.includes(chart as Chart)) notFound();
  const meta = getMeta();
  const thresholds = meta?.definitions.sensitivity_thresholds_usd ?? [500, 1000, 5000];
  const requested = Number((await searchParams).threshold);
  const threshold = thresholds.includes(requested) ? requested : (meta?.definitions.death_volume_usd ?? 1000);

  if (chart === "births" || chart === "share") {
    const census = getCensus();
    if (!census?.hours.length) return <LockedState title="No census data yet">Collection hasn&apos;t produced data yet.</LockedState>;
    return chart === "births" ? <BirthsPanel census={census} /> : <SharePanel census={census} />;
  }

  const res = getSurvival(threshold);
  const overall = res?.overall && !res.overall.insufficient ? res.overall : null;
  if (!overall) return <div className="card p-2"><SurvivalLocked meta={meta} unlockDate={firstDeathObservable(meta)} /></div>;
  if (chart === "survival") return <SurvivalPanel overall={overall} groups={(res?.by_launchpad ?? []).filter((g) => !g.insufficient)} />;
  if (chart === "hazard") return <HazardPanel group={overall} minN={meta?.definitions.min_group_n} />;
  return <CohortPanel weeks={(res?.by_week ?? []).filter((g) => !g.insufficient)} />;
}
