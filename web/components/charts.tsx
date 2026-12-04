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
import { colorFor, pct } from "@/lib/format";
import { initialFor, logoFor } from "@/lib/logos";
import { LaunchpadLogo } from "./LaunchpadLogo";

const GRID = "#1d2126";
const AXIS = "#2a2f35";
const INK2 = "#9aa1a9";
const SURFACE = "#0f1114";

export type Series = { key: string; label: string; color: string; group: GroupSummary; logo?: boolean };

/** Direct label at the end of a curve: the launchpad's logo (or lettered tile). */
function EndLogo({ x, y, label, dy = 0 }: { x?: number; y?: number; label: string; dy?: number }) {
  if (x == null || y == null || Number.isNaN(x) || Number.isNaN(y)) return null;
  y += dy;
  const src = logoFor(label);
  const s = 18;
  return (
    <g transform={`translate(${x + 6}, ${y - s / 2})`} pointerEvents="none">
      <rect width={s} height={s} rx={5} fill={src ? SURFACE : colorFor(label)} stroke="rgba(255,255,255,0.18)" />
      {src ? (
        <image href={src} width={s - 2} height={s - 2} x={1} y={1} clipPath="inset(0 round 4px)" preserveAspectRatio="xMidYMid slice" />
      ) : (
        <text x={s / 2} y={s / 2 + 4} textAnchor="middle" fontSize={10} fontWeight={600} fill="#fff">{initialFor(label)}</text>
      )}
    </g>
  );
}

/** KM curves are step functions: carry each series' value forward between event times,
 *  but never past that series' own follow-up. */
/** Last day with a reliable estimate. The pipeline stops a curve once too few tokens remain at
 *  risk, so a line must end there, not run on to the longest follow-up. -1 = nothing to draw. */
export function lastDay(g: GroupSummary): number {
  const c = g.curve ?? [];
  return c.length ? c[c.length - 1].t : -1;
}

function toRows(series: Series[], showBand: boolean) {
  const maxT = Math.max(0, ...series.map((s) => lastDay(s.group)));
  const rows: Record<string, number | number[] | null>[] = [];
  for (let t = 0; t <= maxT; t++) {
    const row: Record<string, number | number[] | null> = { t };
    for (const s of series) {
      const curve = s.group.curve ?? [];
      if (t > lastDay(s.group)) continue;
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
            {s.logo && <LaunchpadLogo label={s.label} size={14} />}
            <span className="text-[#9c9c9c]">{s.label}</span>
            <span className="ml-auto tabular-nums">{pct(row[s.key] as number, 1)} alive</span>
            {row[`${s.key}__n`] != null && <span className="tabular-nums text-[#9c9c9c]">n={String(row[`${s.key}__n`])}</span>}
          </div>
        ))}
    </div>
  );
}

/** Vertical offsets (px) so end-of-line logos that finish on the same day never overlap. */
function logoOffsets(series: Series[], rows: Record<string, unknown>[], plotH: number) {
  const gap = 22 / plotH;
  const ends = series
    .filter((s) => s.logo)
    .map((s) => {
      const idx = Math.min(rows.length - 1, Math.max(0, lastDay(s.group)));
      return { key: s.key, idx, s: Number(rows[idx]?.[s.key] ?? 0) };
    });
  const out: Record<string, number> = {};
  const byIdx = new Map<number, typeof ends>();
  for (const e of ends) byIdx.set(e.idx, [...(byIdx.get(e.idx) ?? []), e]);
  for (const group of byIdx.values()) {
    group.sort((a, b) => b.s - a.s);
    let prev = Infinity;
    for (const e of group) {
      const adj = Math.min(e.s, prev - gap);
      out[e.key] = (e.s - adj) * plotH;
      prev = adj;
    }
  }
  return out;
}

export function SurvivalChart({ series: all, height = 320 }: { series: Series[]; height?: number }) {
  // A group whose estimate stops at day 0 has nothing to show yet: a flat line at 100% would read as "all survive".
  const series = all.filter((s) => lastDay(s.group) > 0);
  const showBand = series.length === 1;
  const rows = toRows(series, showBand);
  const offsets = logoOffsets(series, rows, height - 64);
  return (
    <div style={{ height }} role="img" aria-label={`Survival curves: ${series.map((s) => s.label).join(", ")}`}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={rows} margin={{ top: 12, right: series.some((s) => s.logo) ? 34 : 16, bottom: 20, left: 0 }}>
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
              // While follow-up is only a few days long, mark each day's value so it can be read.
              dot={rows.length <= 4 ? { r: 3, fill: s.color, stroke: SURFACE, strokeWidth: 1.5 } : false}
              activeDot={{ r: 4, stroke: SURFACE, strokeWidth: 2 }}
              isAnimationActive={false}
              connectNulls={false}
              label={
                s.logo
                  ? (props: { x?: number | string; y?: number | string; index?: number }) =>
                      props.index === Math.min(rows.length - 1, Math.max(0, lastDay(s.group))) ? (
                        <EndLogo key={`end-${s.key}`} x={Number(props.x)} y={Number(props.y)} dy={offsets[s.key]} label={s.label} />
                      ) : (
                        <g key={`n-${s.key}-${props.index}`} />
                      )
                  : undefined
              }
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

export function Legend({
  series,
  shape = "line",
  logos = false,
}: {
  series: { label: string; color: string; n?: number }[];
  shape?: "line" | "square";
  logos?: boolean;
}) {
  return (
    <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-2">
      {series.map((s) => (
        <li key={s.label} className="flex items-center gap-1.5">
          <span className={shape === "square" ? "inline-block h-2.5 w-2.5 rounded-sm" : "inline-block h-0.5 w-4"} style={{ background: s.color }} />
          {logos && s.label !== "Other" && <LaunchpadLogo label={s.label} size={14} />}
          {s.label}
          {s.n !== undefined && <span className="tabular-nums">(n={s.n.toLocaleString()})</span>}
        </li>
      ))}
    </ul>
  );
}
