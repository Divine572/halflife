// Mirrors pipeline/features.py (design_row, birthday_features) and pipeline/cox.py (predict_survival).
// Keep the two in sync: the Python tests check the formula against lifelines.

export type CoxModel =
  | { available: false; reason: string; n?: number; events?: number; death_volume_usd: number }
  | {
      available: true;
      n: number;
      events: number;
      max_followup_days: number;
      covariates: string[];
      coefficients: { name: string; coef: number; hr: number; hr_lo: number; hr_hi: number; p: number }[];
      norm_mean: Record<string, number>;
      strata: string[] | null;
      launchpad_levels: string[];
      baseline: Record<string, { t: number; s0: number | null }[]>;
      c_index_train: number;
      holdout: { c_index: number; n_train: number; n_test: number; test_births_from: number } | null;
      ph_test: { covariate: string; p: number }[];
      ph_alpha: number;
      stratified_because_ph_failed: boolean;
      death_volume_usd: number;
    };

export type Candle = [number, number, number, number, number, number]; // ts, o, h, l, c, v

export type RawFeatures = {
  first_hour_volume: number;
  birthday_volume: number;
  birthday_drawdown: number | null;
  birthday_hours: number;
  launch_hour_utc: number;
  weekend: number;
  mint_live: number | null;
  freeze_live: number | null;
};

export function dayBounds(birthTs: number): [number, number] {
  const start = Math.floor(birthTs / 86400) * 86400;
  return [start, start + 86400];
}

export function authorityFlag(v: unknown): number | null {
  if (v === null || v === undefined) return null;
  const s = String(v).trim().toLowerCase();
  return ["", "no", "none", "null", "false", "revoked"].includes(s) ? 0 : 1;
}

export function birthdayFeatures(birthTs: number, candlesByPool: Record<string, Candle[]>, birthPool: string) {
  const [, dayEnd] = dayBounds(birthTs);
  let v1h = 0,
    vrest = 0;
  for (const rows of Object.values(candlesByPool)) {
    for (const [ts, , , , , v] of rows) {
      if (ts >= dayEnd || ts + 900 <= birthTs) continue;
      if (ts < birthTs + 3600) v1h += v || 0;
      else vrest += v || 0;
    }
  }
  let peak: number | null = null,
    dd = 0;
  for (const [ts, , h, , c] of [...(candlesByPool[birthPool] ?? [])].sort((a, b) => a[0] - b[0])) {
    if (ts >= dayEnd || !c) continue;
    const top = Math.max(h || c, c);
    peak = peak === null ? top : Math.max(peak, top);
    dd = Math.max(dd, 1 - c / peak);
  }
  const d = new Date(birthTs * 1000);
  return {
    first_hour_volume: v1h,
    birthday_volume: vrest,
    birthday_drawdown: peak === null ? null : dd,
    birthday_hours: (dayEnd - birthTs) / 3600,
    launch_hour_utc: d.getUTCHours(),
    weekend: d.getUTCDay() === 0 || d.getUTCDay() === 6 ? 1 : 0,
  };
}

export function designRow(f: RawFeatures): Record<string, number> {
  const h = f.launch_hour_utc;
  return {
    log_first_hour_volume: Math.log1p(f.first_hour_volume),
    log_birthday_volume: Math.log1p(f.birthday_volume),
    birthday_drawdown: f.birthday_drawdown ?? 0,
    birthday_hours: f.birthday_hours,
    mint_live: f.mint_live ?? 0,
    mint_unknown: f.mint_live === null ? 1 : 0,
    freeze_live: f.freeze_live ?? 0,
    freeze_unknown: f.freeze_live === null ? 1 : 0,
    hour_sin: Math.sin((2 * Math.PI * h) / 24),
    hour_cos: Math.cos((2 * Math.PI * h) / 24),
    weekend: f.weekend,
  };
}

export type Prediction = {
  survival: Record<string, number | null>;
  drivers: { name: string; contribution: number; text: string }[];
  stratum: string;
};

const LABELS: Record<string, (x: number, worse: boolean) => string> = {
  log_first_hour_volume: (x, w) =>
    `${w ? "Low" : "Strong"} first-hour volume ($${Math.round(Math.expm1(x)).toLocaleString("en-US")})`,
  log_birthday_volume: (x, w) =>
    `${w ? "Weak" : "Strong"} volume for the rest of launch day ($${Math.round(Math.expm1(x)).toLocaleString("en-US")})`,
  birthday_drawdown: (x, w) => `${w ? "Deep" : "Shallow"} launch-day drawdown (${Math.round(x * 100)}% from peak)`,
  birthday_hours: (x) => `Launched with ${x.toFixed(1)}h left in the UTC day`,
  mint_live: (x) => (x ? "Mint authority still live" : "Mint authority revoked"),
  freeze_live: (x) => (x ? "Freeze authority still live" : "Freeze authority revoked"),
  mint_unknown: () => "Mint authority status unknown at launch",
  freeze_unknown: () => "Freeze authority status unknown at launch",
  weekend: (x) => (x ? "Weekend launch" : "Weekday launch"),
};

export function predict(model: Extract<CoxModel, { available: true }>, x: Record<string, number>, launchpad: string): Prediction {
  const lp = model.launchpad_levels.includes(launchpad) ? launchpad : "Other";
  const row: Record<string, number> = { ...x };
  for (const c of model.covariates) if (c.startsWith("lp_")) row[c] = c === `lp_${lp}` ? 1 : 0;

  const contribs = model.coefficients.map((c) => ({
    name: c.name,
    contribution: c.coef * ((row[c.name] ?? 0) - model.norm_mean[c.name]),
  }));
  const lin = contribs.reduce((a, c) => a + c.contribution, 0);
  const key = model.strata ? lp : "all";
  const base = model.baseline[key] ?? model.baseline["all"] ?? [];
  const survival = Object.fromEntries(base.map((p) => [String(p.t), p.s0 === null ? null : Math.pow(p.s0, Math.exp(lin))]));

  // Hour-of-day enters as sin+cos, and the launchpad as centred indicators (a 0 still contributes):
  // report each as one driver, so the text names the token's own launchpad.
  const merged = new Map<string, number>();
  for (const c of contribs) {
    const k = c.name === "hour_sin" || c.name === "hour_cos" ? "launch_hour" : c.name.startsWith("lp_") ? "launchpad" : c.name;
    merged.set(k, (merged.get(k) ?? 0) + c.contribution);
  }
  const drivers = [...merged.entries()]
    .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))
    .slice(0, 3)
    .map(([name, contribution]) => {
      const worse = contribution > 0;
      let text: string;
      if (name === "launch_hour") text = `Launch hour (${x.hour_sin !== undefined ? hourFrom(x) : "?"}:00 UTC)`;
      else if (name === "launchpad") text = lp === "Other" ? `Launched outside the main launchpads (${launchpad})` : `Launched on ${lp}`;
      else text = (LABELS[name] ?? ((v: number) => `${name} = ${v.toFixed(2)}`))(row[name] ?? 0, worse);
      return { name, contribution, text: `${text}: ${worse ? "raises" : "lowers"} death risk` };
    });
  return { survival, drivers, stratum: key };
}

function hourFrom(x: Record<string, number>) {
  const a = Math.atan2(x.hour_sin, x.hour_cos);
  return String(Math.round((((a / (2 * Math.PI)) * 24) % 24 + 24) % 24)).padStart(2, "0");
}
