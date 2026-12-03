import fs from "node:fs";
import path from "node:path";

// Exported by pipeline/export.py. Read at build time; the site is static.
const PUBLIC_DIR = path.join(process.cwd(), "data");

export type CurvePoint = { t: number; s: number | null; lo: number | null; hi: number | null; at_risk: number; deaths: number };
export type HazardPoint = { t: number; h: number | null; at_risk: number; deaths: number };

export type GroupSummary = {
  label: string;
  n: number;
  events: number;
  insufficient?: boolean;
  max_followup_days?: number;
  s_at?: Record<string, number | null>;
  median_days?: number | null;
  curve?: CurvePoint[];
  hazard?: HazardPoint[];
};

export type LogRank =
  | { available: false; reason: string }
  | {
      available: true;
      groups: string[];
      statistic: number;
      df: number;
      p: number;
      reference: string;
      pairwise: { a: string; b: string; statistic: number; p: number }[];
    };

export type SurvivalResult = {
  death_volume_usd: number;
  n: number;
  overall: GroupSummary | null;
  by_launchpad: GroupSummary[];
  by_week: GroupSummary[];
  logrank?: LogRank;
};

export type Meta = {
  generated_at: string;
  obs_end: string | null;
  definitions: {
    birth: string;
    death_volume_usd: number;
    death_days: number;
    skip_birth_day: boolean;
    sensitivity_thresholds_usd: number[];
    min_group_n: number;
  };
  sampling: { rates_by_first_dex: Record<string, number>; default_rate: number };
  collection: {
    cohort_start: string | null;
    newest_pool_seen: string | null;
    pools_discovered: number;
    tokens_born_in_window: number;
    tokens_sampled: number;
    tokens_with_lifecycle: number;
    tokens_pre_cohort_excluded: number;
    first_pool_dex_counts: { dex_id: string; tokens: number; sampled: number }[];
    collector_runs: number;
    collector_late_arrivals: number;
  };
  attribution: { text: string; url: string };
};

function readJson<T>(name: string): T | null {
  try {
    return JSON.parse(fs.readFileSync(path.join(PUBLIC_DIR, name), "utf8")) as T;
  } catch {
    return null;
  }
}

export function getMeta(): Meta | null {
  return readJson<Meta>("meta.json");
}

export function getSurvival(threshold: number): SurvivalResult | null {
  return readJson<SurvivalResult>(`survival_${threshold}.json`);
}

export function getAllSurvival(meta: Meta | null): Record<number, SurvivalResult | null> {
  const thresholds = meta?.definitions.sensitivity_thresholds_usd ?? [500, 1000, 5000];
  return Object.fromEntries(thresholds.map((t) => [t, getSurvival(t)]));
}

export type Census = {
  from?: string;
  to?: string;
  hours_covered?: number;
  tokens?: number;
  tokens_per_day?: number | null;
  groups: string[];
  launchpads: { launchpad: string; tokens: number; share: number }[];
  hours: ({ t: string } & Record<string, number | string>)[];
};

export function getCensus(): Census | null {
  return readJson<Census>("census.json");
}

/** First date a death can be confirmed: the cohort's first birth day + skipped birth day + death_days, then +1 for the day to complete. */
export function firstDeathObservable(meta: Meta | null): string | null {
  const start = meta?.collection.cohort_start;
  if (!start) return null;
  const d = new Date(start.slice(0, 10) + "T00:00:00Z");
  const skip = meta.definitions.skip_birth_day ? 1 : 0;
  d.setUTCDate(d.getUTCDate() + skip + meta.definitions.death_days);
  return d.toISOString().slice(0, 10);
}

export type ReportIndexEntry = { week: string; from: string; to: string; complete: boolean; tokens: number; followed: number };
type ReportGroup = { label: string; n: number; events: number; insufficient?: boolean; s_at?: Record<string, number | null> | null; median_days?: number | null };
export type WeeklyReport = {
  week: string;
  from: string;
  to: string;
  complete: boolean;
  death_volume_usd: number;
  census: {
    tokens: number;
    hours_covered: number;
    launchpads: { launchpad: string; tokens: number; share: number }[];
    peak_hour?: { t: string; tokens: number } | null;
  };
  mortality: ReportGroup & { max_followup_days?: number | null };
  by_launchpad: ReportGroup[];
  changes: string[];
  markdown: string;
};

export function getReportIndex(): ReportIndexEntry[] {
  return readJson<ReportIndexEntry[]>("reports/index.json") ?? [];
}

const WEEK_RE = /^\d{4}-W\d{2}$/;
export function getReport(week: string): WeeklyReport | null {
  return WEEK_RE.test(week) ? readJson<WeeklyReport>(`reports/${week}.json`) : null;
}
