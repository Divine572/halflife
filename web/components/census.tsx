"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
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

export function BirthsChart({ census, height = 280 }: { census: Census; height?: number }) {
  const groups = census.groups;
  const { size, bars } = censusBars(census);
  // With blocks of several hours, label each day once (at its midnight block).
  const ticks = size > 1 ? bars.filter((b) => new Date(b.t).getUTCHours() === 0).map((b) => b.t) : undefined;
  return (
    <div style={{ height }} role="img" aria-label="New launchpad tokens per hour, stacked by launchpad">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={bars} margin={{ top: 4, right: 16, bottom: 0, left: -8 }} barCategoryGap={2} maxBarSize={28}>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis
            dataKey="t"
            tickFormatter={size > 1 ? dayLabel : hourLabel}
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
              if (!active || !payload?.length) return null;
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
                      Average per hour{Number(row.hours) < size ? ` (${row.hours}h so far)` : ""}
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
        </BarChart>
      </ResponsiveContainer>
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
