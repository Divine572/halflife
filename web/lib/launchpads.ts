import type { Census, GroupSummary, SurvivalResult } from "./data";
import { slugify } from "./format";

export type LaunchpadEntry = {
  slug: string;
  label: string;
  census: { tokens: number; share: number; per_day: number | null } | null;
  survival: GroupSummary | null;
};

/** Every launchpad seen in the census or the survival results. */
export function launchpadIndex(census: Census | null, survival: SurvivalResult | null): LaunchpadEntry[] {
  const labels = new Set<string>([
    ...(census?.launchpads.map((l) => l.launchpad) ?? []),
    ...(survival?.by_launchpad.map((g) => g.label) ?? []),
  ]);
  labels.delete("Other");
  return [...labels]
    .map((label) => {
      const c = census?.launchpads.find((l) => l.launchpad === label);
      return {
        slug: slugify(label),
        label,
        census: c ? { tokens: c.tokens, share: c.share, per_day: census?.tokens_per_day ? Math.round(c.share * census.tokens_per_day) : null } : null,
        survival: survival?.by_launchpad.find((g) => g.label === label) ?? null,
      };
    })
    .sort((a, b) => (b.census?.tokens ?? 0) - (a.census?.tokens ?? 0) || (b.survival?.n ?? 0) - (a.survival?.n ?? 0));
}
