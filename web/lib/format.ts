// Categorical slots (dark-mode steps of the validated reference palette), assigned to
// launchpads in a fixed order so a launchpad keeps its colour under any filter.
export const LAUNCHPAD_COLORS: Record<string, string> = {
  "pump.fun": "#338ced",
  "stonk.fun": "#e76624",
  "Meteora DBC": "#00a888",
  LaunchLab: "#d28e05",
  Bags: "#e24d8b",
  "letsbonk.fun": "#0aac23",
  Meteora: "#9887ef",
  Raydium: "#eb6263",
};
export const OTHER_COLOR = "#6b7280";
export const OVERALL_COLOR = "#efefef";

export const colorFor = (label: string) => LAUNCHPAD_COLORS[label] ?? OTHER_COLOR;

export function pct(x: number | null | undefined, digits = 0): string {
  if (x === null || x === undefined) return "n/a";
  return `${(x * 100).toFixed(digits)}%`;
}

export function days(x: number | null | undefined): string {
  if (x === null || x === undefined) return "not reached";
  return x === 1 ? "1 day" : `${x} days`;
}

/** Median for display. "not reached" only when day 1 was measured and the curve stayed above
 *  one half; null (shown as "-") when there is no reliable curve yet to judge from. */
export function medianText(g: { median_days?: number | null; s_at?: Record<string, number | null> | null } | null | undefined): string | null {
  if (!g) return null;
  if (g.median_days != null) return days(g.median_days);
  return g.s_at?.["1"] != null ? "not reached" : null;
}

/** p-values: tiny ones as "< 0.0001", never a rounded-to-zero "0.0e+0". */
export const fmtP = (p: number) => (p < 0.0001 ? "< 0.0001" : p < 0.001 ? p.toFixed(4) : p.toFixed(3));
/** "p = 0.012" or "p < 0.0001", for running text. */
export const pEq = (p: number) => (p < 0.0001 ? "p < 0.0001" : `p = ${fmtP(p)}`);

export function usd(x: number): string {
  return `$${x.toLocaleString("en-US")}`;
}

export function fmtDate(iso: string | null | undefined): string {
  if (!iso) return "n/a";
  return new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

export const slugify = (label: string) => label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export const fmtDay = (iso: string) =>
  new Date(iso.slice(0, 10) + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
