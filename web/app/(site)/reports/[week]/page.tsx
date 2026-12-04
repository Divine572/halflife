import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Attribution, LockedState } from "@/components/ChartFrame";
import { LaunchpadLogo } from "@/components/LaunchpadLogo";
import { getReport, getReportIndex, type WeeklyReport } from "@/lib/data";
import { colorFor, fmtDay, medianText, pct, usd } from "@/lib/format";

export function generateStaticParams() {
  const idx = getReportIndex();
  return idx.length ? idx.map((r) => ({ week: r.week })) : [{ week: "none" }];
}

export default function ReportPage({ params }: PageProps<"/reports/[week]">) {
  return (
    <Suspense fallback={<div className="card h-96 animate-pulse" />}>
      <Report params={params} />
    </Suspense>
  );
}

const dead = (s: number | null | undefined) => (s == null ? null : pct(1 - s));

async function Report({ params }: Pick<PageProps<"/reports/[week]">, "params">) {
  const { week } = await params;
  const r = getReport(week);
  if (!r) notFound();
  const c = r.census;
  const m = r.mortality;
  const perDay = c.hours_covered ? Math.round((c.tokens / c.hours_covered) * 24) : null;
  const top = c.launchpads[0];
  const mOk = !m.insufficient && m.n > 0;
  const rows = r.by_launchpad.filter((g) => !g.insufficient);

  return (
    <div className="space-y-10">
      <header className="space-y-4">
        <Link href="/reports" className="text-xs text-ink-2 hover:text-ink">← All reports</Link>
        <div className="flex flex-wrap items-end gap-x-4 gap-y-2">
          <h1 className="text-4xl font-semibold tracking-[-0.035em]">Week {r.week.split("-W")[1]}, {r.week.slice(0, 4)}</h1>
          <span className="pb-1 text-ink-2">
            {fmtDay(r.from)} to {fmtDay(r.to)}
          </span>
          {!r.complete && <span className="mb-1.5 rounded-full border border-line-strong px-2 py-0.5 text-[11px] text-ink-2">In progress: numbers will change</span>}
          <a href={`/api/reports/${r.week}`} className="mb-1 ml-auto rounded-lg border border-line-strong px-3 py-1.5 text-xs text-ink-2 transition-colors hover:text-ink">
            Markdown
          </a>
        </div>
      </header>

      <section className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line lg:grid-cols-4">
        <Tile label="Launchpad tokens born" value={c.tokens ? c.tokens.toLocaleString() : null} hint={c.hours_covered ? `${c.hours_covered}h observed` : undefined} />
        <Tile label="Per day" value={perDay?.toLocaleString() ?? null} hint="Average over observed hours" />
        <Tile label="Dead by day 1" value={mOk ? dead(m.s_at?.["1"]) : null} hint={mOk ? `n=${m.n.toLocaleString()} followed` : "Not observable yet"} />
        <Tile label="Median lifespan" value={mOk ? medianText(m) : null} hint={mOk ? `${usd(r.death_volume_usd)} death threshold` : "Not observable yet"} />
      </section>

      <div className="grid gap-6 lg:grid-cols-5">
        <section className="card p-6 lg:col-span-3">
          <h2 className="text-[11px] uppercase tracking-[0.1em] text-ink-3">The cohort</h2>
          {c.tokens ? (
            <>
              <p className="mt-2 text-lg text-ink">
                {top.launchpad} launched {pct(top.share)} of the week&apos;s launchpad tokens
                {c.peak_hour ? `; the busiest hour (${fmtHour(c.peak_hour.t)} UTC) saw ${c.peak_hour.tokens.toLocaleString()}.` : "."}
              </p>
              <ShareBars census={c} />
            </>
          ) : (
            <p className="mt-2 text-sm text-ink-2">No launches observed in the collected window.</p>
          )}
        </section>

        <section className="card p-6 lg:col-span-2">
          <h2 className="text-[11px] uppercase tracking-[0.1em] text-ink-3">What changed</h2>
          {r.changes.length ? (
            <ul className="mt-3 space-y-3 text-sm text-ink">
              {r.changes.map((x) => (
                <li key={x} className="flex gap-2.5">
                  <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-ink-3" />
                  {x}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-ink-2">Nothing to compare yet: a change is only stated when both weeks have enough data.</p>
          )}
        </section>
      </div>

      <section className="card p-6">
        <h2 className="text-[11px] uppercase tracking-[0.1em] text-ink-3">Mortality · death = daily volume under {usd(r.death_volume_usd)} for 3 days</h2>
        {mOk ? (
          <>
            <p className="mt-2 text-lg text-ink">
              {m.n.toLocaleString()} followed tokens, {m.events.toLocaleString()} confirmed deaths
              {m.max_followup_days != null ? `, up to ${m.max_followup_days} days of follow-up` : ""}.
            </p>
            {rows.length > 0 && (
              <table className="mt-5 w-full text-sm">
                <thead>
                  <tr className="border-b border-line text-left text-[11px] uppercase tracking-[0.1em] text-ink-3">
                    <th className="py-2 font-medium">Launchpad</th>
                    <th className="py-2 text-right font-medium">Followed</th>
                    <th className="py-2 text-right font-medium">Dead by day 1</th>
                    <th className="py-2 text-right font-medium">Dead by day 7</th>
                    <th className="py-2 text-right font-medium">Median</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((g) => (
                    <tr key={g.label} className="border-b border-line last:border-0">
                      <td className="py-2.5">
                        <span className="flex items-center gap-2.5">
                          <LaunchpadLogo label={g.label} size={20} />
                          {g.label}
                        </span>
                      </td>
                      <td className="num py-2.5 text-right text-ink-2">{g.n.toLocaleString()}</td>
                      <td className="num py-2.5 text-right">{dead(g.s_at?.["1"]) ?? "-"}</td>
                      <td className="num py-2.5 text-right">{dead(g.s_at?.["7"]) ?? "-"}</td>
                      <td className="num py-2.5 text-right">{medianText(g) ?? "-"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </>
        ) : (
          <div className="mt-4">
            <LockedState title="Not observable yet">
              A death is confirmed only after 3 full days of low volume, and a group needs at least 30 followed tokens.{" "}
              {m.n ? `${m.n.toLocaleString()} of this week's tokens are being followed; none has a confirmed death yet.` : "No tokens from this week are being followed yet."}
            </LockedState>
          </div>
        )}
      </section>

      <p className="flex justify-between text-xs text-ink-3">
        <span>Kaplan-Meier, censoring-aware and weighted for sampling. Launch counts cover every launchpad token, not just the sample.</span>
        <Attribution />
      </p>
    </div>
  );
}

const fmtHour = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "UTC" });

function ShareBars({ census }: { census: WeeklyReport["census"] }) {
  const max = census.launchpads[0]?.share ?? 1;
  return (
    <ul className="mt-5 space-y-2.5">
      {census.launchpads.map((l) => (
        <li key={l.launchpad} className="grid grid-cols-[9rem_1fr_7rem] items-center gap-3 text-sm">
          <span className="flex items-center gap-2 truncate text-ink">
            <LaunchpadLogo label={l.launchpad} size={18} />
            {l.launchpad}
          </span>
          <span className="h-2 rounded-full bg-white/[0.04]">
            <span className="block h-2 rounded-full" style={{ width: `${Math.max(1, (l.share / max) * 100)}%`, background: colorFor(l.launchpad) }} />
          </span>
          <span className="num text-right text-ink-2">
            {l.tokens.toLocaleString()} <span className="text-ink-3">· {pct(l.share, l.share < 0.01 ? 1 : 0)}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

function Tile({ label, value, hint }: { label: string; value: string | null; hint?: string }) {
  return (
    <div className="bg-surface p-5 sm:p-6">
      <div className="text-xs text-ink-2">{label}</div>
      <div className={`num mt-3 text-3xl font-medium ${value ? "text-ink" : "text-ink-3"}`}>{value ?? "-"}</div>
      <div className="mt-2.5 h-4 text-xs text-ink-3">{hint}</div>
    </div>
  );
}
