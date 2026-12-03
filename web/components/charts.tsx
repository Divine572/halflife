"use client";

import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { GroupSummary } from "@/lib/data";
import { pct } from "@/lib/format";

const GRID = "#1d2126";
const AXIS = "#2a2f35";
const INK2 = "#9aa1a9";
const SURFACE = "#0f1114";

export type Series = { key: string; label: string; color: string; group: GroupSummary };

/** KM curves are step functions: carry each series' value forward between event times,
 *  but never past that series' own follow-up. */
function toRows(series: Series[], showBand: boolean) {
  const maxT = Math.max(0, ...series.map((s) => s.group.max_followup_days ?? 0));
  const rows: Record<string, number | number[] | null>[] = [];
  for (let t = 0; t <= maxT; t++) {
    const row: Record<string, number | number[] | null> = { t };
    for (const s of series) {
      const curve = s.group.curve ?? [];
      if (t > (s.group.max_followup_days ?? -1)) continue;
      const pt = [...curve].reverse().find((p) => p.t <= t);
      row[s.key] = pt ? pt.s : 1;
      row[`${s.key}__n`] = curve.find((p) => p.t >= t)?.at_risk ?? null;
      if (showBand && pt && pt.lo !== null && pt.hi !== null) row[`${s.key}__band`] = [pt.lo, pt.hi];
    }
    rows.push(row);
  }
  return rows;
}

type TooltipPayload = { dataKey?: string | number; value?: unknown; payload?: Record<string, unknown> }[];

function SurvivalTooltip({ active, payload, label, series }: { active?: boolean; payload?: TooltipPayload; label?: number; series: Series[] }) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload ?? {};
  return (
    <div className="rounded-xl border border-line-strong bg-[#0b0c0e]/95 px-3.5 py-2.5 text-xs shadow-2xl">
      <div className="mb-1 font-medium text-[#efefef]">Day {label}</div>
      {series
        .filter((s) => typeof row[s.key] === "number")
        .map((s) => (
          <div key={s.key} className="flex items-center gap-2 text-[#efefef]">
            <span className="inline-block h-0.5 w-3" style={{ background: s.color }} />
            <span className="text-[#9c9c9c]">{s.label}</span>
            <span className="ml-auto tabular-nums">{pct(row[s.key] as number, 1)} alive</span>
            {row[`${s.key}__n`] != null && <span className="tabular-nums text-[#9c9c9c]">n={String(row[`${s.key}__n`])}</span>}
          </div>
        ))}
    </div>
  );
}

export function SurvivalChart({ series, height = 320 }: { series: Series[]; height?: number }) {
  const showBand = series.length === 1;
  const rows = toRows(series, showBand);
  return (
    <div style={{ height }} role="img" aria-label={`Survival curves: ${series.map((s) => s.label).join(", ")}`}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={rows} margin={{ top: 8, right: 16, bottom: 20, left: 0 }}>
          <CartesianGrid stroke={GRID} strokeDasharray="0" vertical={false} />
          <XAxis
            dataKey="t"
            type="number"
            domain={[0, "dataMax"]}
            allowDecimals={false}
            stroke={AXIS}
            tick={{ fill: INK2, fontSize: 12 }}
            label={{ value: "Days since launch", position: "insideBottom", offset: -12, fill: INK2, fontSize: 12 }}
          />
          <YAxis
            domain={[0, 1]}
            tickFormatter={(v) => pct(v)}
            stroke={AXIS}
            tick={{ fill: INK2, fontSize: 12 }}
            width={48}
          />
          <Tooltip content={<SurvivalTooltip series={series} />} cursor={{ stroke: INK2, strokeWidth: 1 }} />
          {showBand && (
            <Area
              dataKey={`${series[0].key}__band`}
              type="stepAfter"
              stroke="none"
              fill={series[0].color}
              fillOpacity={0.15}
              isAnimationActive={false}
              activeDot={false}
            />
          )}
          {series.map((s) => (
            <Line
              key={s.key}
              dataKey={s.key}
              type="stepAfter"
              stroke={s.color}
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 4, stroke: SURFACE, strokeWidth: 2 }}
              isAnimationActive={false}
              connectNulls={false}
            />
          ))}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

export function HazardChart({ group, color, height = 260 }: { group: GroupSummary; color: string; height?: number }) {
  const rows = (group.hazard ?? []).filter((p) => p.t >= 1).map((p) => ({ ...p, hp: p.h }));
  return (
    <div style={{ height }} role="img" aria-label="Daily hazard rate">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 8, right: 16, bottom: 20, left: 0 }} barCategoryGap={2}>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis
            dataKey="t"
            stroke={AXIS}
            tick={{ fill: INK2, fontSize: 12 }}
            label={{ value: "Day since launch", position: "insideBottom", offset: -12, fill: INK2, fontSize: 12 }}
          />
          <YAxis tickFormatter={(v) => pct(v)} stroke={AXIS} tick={{ fill: INK2, fontSize: 12 }} width={48} />
          <Tooltip
            cursor={{ fill: "rgba(255,255,255,0.05)" }}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const p = payload[0].payload as { t: number; h: number; at_risk: number; deaths: number };
              return (
                <div className="rounded-lg border border-white/10 bg-[#0b0b0b] px-3 py-2 text-xs text-[#efefef] shadow-lg">
                  <div className="font-medium">Day {p.t}</div>
                  <div>
                    {pct(p.h, 1)} of tokens alive at the start of the day died that day
                  </div>
                  <div className="text-[#9c9c9c]">
                    {p.deaths} deaths among {p.at_risk} sampled tokens at risk
                  </div>
                </div>
              );
            }}
          />
          <Bar dataKey="hp" fill={color} radius={[4, 4, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function Legend({ series, shape = "line" }: { series: { label: string; color: string; n?: number }[]; shape?: "line" | "square" }) {
  return (
    <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-2">
      {series.map((s) => (
        <li key={s.label} className="flex items-center gap-1.5">
          <span className={shape === "square" ? "inline-block h-2.5 w-2.5 rounded-sm" : "inline-block h-0.5 w-4"} style={{ background: s.color }} />
          {s.label}
          {s.n !== undefined && <span className="tabular-nums">(n={s.n.toLocaleString()})</span>}
        </li>
      ))}
    </ul>
  );
}
