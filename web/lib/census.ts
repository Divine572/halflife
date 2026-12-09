import type { Census } from "./data";

/** At most this many bars, so each stays wide enough to read. */
const MAX_BARS = 48;
const BUCKETS = [1, 2, 3, 6, 12, 24];

export function bucketHoursFor(n: number): number {
  return BUCKETS.find((b) => Math.ceil(n / b) <= MAX_BARS) ?? 24;
}

export type CensusBar = { t: string; hours: number } & Record<string, number | string>;

/**
 * Groups hourly rows into fixed UTC blocks (aligned to midnight). Each bar holds
 * the average launches per hour in its block, so the y-axis still reads per hour.
 */
export function censusBars(census: Census): { size: number; bars: CensusBar[] } {
  const size = bucketHoursFor(census.hours.length);
  if (size === 1) return { size, bars: census.hours.map((h) => ({ ...h, hours: 1 })) };
  const blocks = new Map<string, { t: string; hours: number; sums: Record<string, number> }>();
  for (const h of census.hours) {
    const d = new Date(h.t);
    d.setUTCHours(Math.floor(d.getUTCHours() / size) * size, 0, 0, 0);
    const key = d.toISOString();
    const b = blocks.get(key) ?? { t: key, hours: 0, sums: {} };
    b.hours += 1;
    for (const g of census.groups) b.sums[g] = (b.sums[g] ?? 0) + (Number(h[g]) || 0);
    blocks.set(key, b);
  }
  const bars = [...blocks.values()].map((b) => {
    const row: CensusBar = { t: b.t, hours: b.hours };
    for (const g of census.groups) row[g] = Math.round(b.sums[g] / b.hours);
    return row;
  });
  return { size, bars };
}

/** Footer text saying what each bar covers, or "" for hourly bars. */
export function bucketNote(hourCount: number): string {
  const size = bucketHoursFor(hourCount);
  return size > 1 ? `each bar is the hourly average over ${size === 24 ? "a day" : `${size} hours`}` : "";
}
