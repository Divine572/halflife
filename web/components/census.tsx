"use client";

import { useMemo, useState } from "react";
import { Area, AreaChart, Bar, BarChart, Brush, CartesianGrid, ReferenceArea, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Census } from "@/lib/data";
import { colorFor, pct, slugify } from "@/lib/format";
import Link from "next/link";
import { LaunchpadLogo } from "./LaunchpadLogo";
import { censusBars } from "@/lib/census";

const GRID = "#1d2126";
const AXIS = "#2a2f35";
const INK2 = "#9aa1a9";
const SURFACE = "#0f1114";

const hourLabel = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
const dayLabel = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const dayHourLabel = (iso: string) => `${dayLabel(iso)}, ${hourLabel(iso)}`;
const blockLabel = (iso: string, hours: number) => {
  if (hours <= 1) return `${dayHourLabel(iso)} UTC`;
  if (hours >= 24) return `${dayLabel(iso)} (UTC day)`;
  const end = new Date(new Date(iso).getTime() + hours * 3600_000).toISOString();
  return `${dayHourLabel(iso)} to ${hourLabel(end)} UTC`;
};

const HOUR = 3600_000;
const ms = (iso: string) => new Date(iso).getTime();
const PRESETS = [
  { label: "24h", hours: 24 },
  { label: "3d", hours: 72 },
  { label: "7d", hours: 168 },
  { label: "All", hours: Infinity },
];
const blockWord = (size: number) => (size === 1 ? "one hour" : size === 24 ? "the hourly average over a day" : `the hourly average over ${size} hours`);

type Range = [number, number]; // inclusive indices into census.hours

/**
 * Hourly launches, stacked by launchpad. Zoom with the range buttons, by dragging
 * across the chart, or with the handles of the overview strip underneath. Bars
 * fall back to single hours once the visible window is short enough.
 */
export function BirthsChart({ census, height = 280 }: { census: Census; height?: number }) {
  const groups = census.groups;
  const all = census.hours;
  const last = all.length - 1;
  const [range, setRangeState] = useState<Range>([0, last]);
  // Buttons and drag-zoom remount the overview brush so its handles jump to the
  // new window; the brush's own handle drags update the range without a remount.
  const [brushKey, setBrushKey] = useState(0);
  const setRange = (r: Range) => {
    setRangeState(r);
    setBrushKey((k) => k + 1);
  };
  const [drag, setDrag] = useState<{ a: string; b: string } | null>(null);
  const [lo, hi] = [Math.max(0, Math.min(range[0], last)), Math.max(0, Math.min(range[1], last))];
  const zoomed = lo > 0 || hi < last;

  const { size, bars } = useMemo(() => censusBars(all.slice(lo, hi + 1), groups), [all, groups, lo, hi]);
  const overview = useMemo(
    () => all.map((h) => ({ t: h.t, total: groups.reduce((a, g) => a + (Number(h[g]) || 0), 0) })),
    [all, groups],
  );
  // With blocks of several hours, label each day once (at its midnight block).
  const ticks = size > 1 ? bars.filter((b) => new Date(b.t).getUTCHours() === 0).map((b) => b.t) : undefined;

  // Map a dragged span of bars (block start times) back to hourly indices.
  const zoomTo = (a: string, b: string) => {
    const [from, to] = ms(a) <= ms(b) ? [ms(a), ms(b)] : [ms(b), ms(a)];
    const end = to + size * HOUR;
    const i = all.findIndex((h) => ms(h.t) >= from);
    let j = -1;
    for (let k = last; k >= 0; k--) if (ms(all[k].t) < end) { j = k; break; }
    if (i >= 0 && j >= i && j - i >= 2) setRange([i, j]);
  };

  const preset = PRESETS.find((p) => (p.hours === Infinity ? !zoomed : hi === last && hi - lo + 1 === Math.min(p.hours, all.length)));

  if (!all.length) return null;
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div role="radiogroup" aria-label="Time range" className="flex rounded-lg border border-line bg-surface p-0.5">
          {PRESETS.filter((p) => p.hours === Infinity || p.hours < all.length).map((p) => (
            <button
              key={p.label}
              role="radio"
              aria-checked={preset === p}
              onClick={() => setRange(p.hours === Infinity ? [0, last] : [Math.max(0, last - p.hours + 1), last])}
              className={`num rounded-md px-3 py-1 text-xs transition-colors ${preset === p ? "bg-white/[0.09] text-ink shadow-sm" : "text-ink-2 hover:text-ink"}`}
            >
              {p.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-3 text-xs text-ink-3">
          <span className="hidden sm:inline">Drag across the chart to zoom in</span>
          {zoomed && (
            <button onClick={() => setRange([0, last])} className="rounded-md border border-line px-2.5 py-1 text-ink-2 hover:text-ink">
              Reset zoom
            </button>
          )}
        </div>
      </div>

      <div style={{ height }} role="img" aria-label="New launchpad tokens per hour, stacked by launchpad" className="cursor-crosshair select-none">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={bars}
            margin={{ top: 4, right: 16, bottom: 0, left: -8 }}
            barCategoryGap={2}
            maxBarSize={28}
            onMouseDown={(st) => st?.activeLabel != null && setDrag({ a: String(st.activeLabel), b: String(st.activeLabel) })}
            onMouseMove={(st) => drag && st?.activeLabel != null && setDrag({ ...drag, b: String(st.activeLabel) })}
            onMouseUp={() => {
              if (drag && drag.a !== drag.b) zoomTo(drag.a, drag.b);
              setDrag(null);
            }}
            onMouseLeave={() => setDrag(null)}
          >
            <CartesianGrid stroke={GRID} vertical={false} />
            <XAxis
              dataKey="t"
              tickFormatter={size > 1 ? dayLabel : (iso: string) => (new Date(iso).getUTCHours() === 0 ? dayLabel(iso) : hourLabel(iso))}
              ticks={ticks}
              interval={size > 1 ? 0 : "preserveStartEnd"}
              stroke={AXIS}
              tick={{ fill: INK2, fontSize: 11 }}
              tickLine={false}
              minTickGap={40}
            />
            <YAxis stroke={AXIS} tick={{ fill: INK2, fontSize: 11 }} tickLine={false} axisLine={false} width={48} tickFormatter={(v) => v.toLocaleString()} />
            <Tooltip
              cursor={{ fill: "rgba(255,255,255,0.04)" }}
              content={({ active, payload }) => {
                if (drag || !active || !payload?.length) return null;
                const row = payload[0].payload as Record<string, number | string>;
                const total = groups.reduce((a, g) => a + (Number(row[g]) || 0), 0);
                return (
                  <div className="min-w-48 rounded-xl border border-line-strong bg-[#0b0c0e]/95 px-3.5 py-2.5 text-xs shadow-2xl backdrop-blur">
                    <div className="mb-1.5 flex justify-between gap-4 font-medium text-ink">
                      <span>{blockLabel(String(row.t), size)}</span>
                      <span className="num">{total.toLocaleString()}</span>
                    </div>
                    {size > 1 && (
                      <div className="mb-1.5 text-ink-3">
                        Average per hour{Number(row.hours) < size ? ` (${row.hours}h in view)` : ""}
                      </div>
                    )}
                    {[...groups].reverse().map((g) => (
                      <div key={g} className="flex items-center gap-2 py-0.5">
                        <span className="h-2 w-2 rounded-sm" style={{ background: colorFor(g) }} />
                        {g !== "Other" && <LaunchpadLogo label={g} size={14} />}
                        <span className="text-ink-2">{g}</span>
                        <span className="num ml-auto text-ink">{Number(row[g] || 0).toLocaleString()}</span>
                      </div>
                    ))}
                  </div>
                );
              }}
            />
            {groups.map((g, i) => (
              <Bar
                key={g}
                dataKey={g}
                stackId="a"
                fill={colorFor(g)}
                stroke={SURFACE}
                strokeWidth={bars.length > 72 ? 0 : 1}
                radius={i === groups.length - 1 ? [3, 3, 0, 0] : 0}
                isAnimationActive={false}
              />
            ))}
            {drag && drag.a !== drag.b && (
              <ReferenceArea x1={drag.a} x2={drag.b} fill="#ffffff" fillOpacity={0.08} stroke="#ffffff" strokeOpacity={0.3} />
            )}
          </BarChart>
        </ResponsiveContainer>
      </div>

      {all.length > 24 && (
        <div className="mt-3" style={{ height: 44 }}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart key={brushKey} data={overview} margin={{ top: 0, right: 16, bottom: 0, left: 40 }}>
              <Brush
                dataKey="t"
                height={44}
                startIndex={lo}
                endIndex={hi}
                travellerWidth={10}
                stroke="#4a5058"
                fill={SURFACE}
                tickFormatter={() => ""}
                onChange={(r) => {
                  if (r.startIndex != null && r.endIndex != null && (r.startIndex !== lo || r.endIndex !== hi)) setRangeState([r.startIndex, r.endIndex]);
                }}
              >
                <AreaChart data={overview}>
                  <Area dataKey="total" stroke="#4f8fe8" strokeWidth={1} fill="#4f8fe8" fillOpacity={0.25} isAnimationActive={false} />
                </AreaChart>
              </Brush>
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}

      <p className="mt-2 text-xs text-ink-3">
        Showing {dayHourLabel(all[lo].t)} to {dayHourLabel(new Date(ms(all[hi].t) + HOUR).toISOString())} UTC · each bar is {blockWord(size)}
        {all.length > 24 && " · drag the handles below the chart to resize the window"}
      </p>
    </div>
  );
}

export function LaunchpadLeaderboard({ census }: { census: Census }) {
  const max = Math.max(...census.launchpads.map((l) => l.share), 0.0001);
  const perDay = (share: number) =>
    census.tokens_per_day ? Math.round(share * census.tokens_per_day).toLocaleString() : "n/a";
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="text-left text-[11px] uppercase tracking-[0.1em] text-ink-3">
          <th className="pb-2 font-medium">Launchpad</th>
          <th className="pb-2 text-right font-medium">Per day</th>
          <th className="w-[38%] pb-2 pl-4 text-right font-medium">Share</th>
        </tr>
      </thead>
      <tbody>
        {census.launchpads.map((l) => (
          <tr key={l.launchpad} className="border-t border-line">
            <td className="py-2.5">
              <Link href={`/launchpads/${slugify(l.launchpad)}`} className="flex items-center gap-2.5 hover:underline">
                <LaunchpadLogo label={l.launchpad} />
                <span className="text-ink">{l.launchpad}</span>
              </Link>
            </td>
            <td className="num py-2.5 text-right text-ink-2">{perDay(l.share)}</td>
            <td className="py-2.5 pl-4">
              <div className="flex items-center justify-end gap-2.5">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.05]">
                  <div className="h-full rounded-full" style={{ width: `${(l.share / max) * 100}%`, background: colorFor(l.launchpad) }} />
                </div>
                <span className="num w-12 text-right text-ink">{pct(l.share, l.share < 0.01 ? 1 : 0)}</span>
              </div>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
