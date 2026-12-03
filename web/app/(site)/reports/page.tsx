import Link from "next/link";
import { Attribution } from "@/components/ChartFrame";
import { getReportIndex } from "@/lib/data";
import { fmtDay } from "@/lib/format";

export const metadata = { title: "Weekly reports · halflife" };

export default function ReportsPage() {
  const reports = getReportIndex();
  return (
    <div className="space-y-8">
      <header className="max-w-2xl space-y-3">
        <h1 className="text-4xl font-semibold tracking-[-0.035em]">Weekly reports</h1>
        <p className="leading-relaxed text-ink-2">
          One note per launch week: how many tokens were born, where, and how many of them have died. Every sentence is generated from the data, and
          a statement is left out when the sample can&apos;t support it.
        </p>
      </header>
      {reports.length ? (
        <div className="card divide-y divide-line">
          {reports.map((r) => (
            <Link key={r.week} href={`/reports/${r.week}`} className="flex flex-wrap items-center gap-x-6 gap-y-1 px-5 py-4 transition-colors hover:bg-white/[0.02]">
              <span className="num w-24 font-medium text-ink">{r.week}</span>
              <span className="text-sm text-ink-2">
                {fmtDay(r.from)} to {fmtDay(r.to)}
              </span>
              {!r.complete && <span className="rounded-full border border-line-strong px-2 py-0.5 text-[11px] text-ink-2">In progress</span>}
              <span className="num ml-auto text-sm text-ink-2">
                {r.tokens.toLocaleString()} launches · {r.followed.toLocaleString()} followed
              </span>
              <span aria-hidden className="text-ink-3">→</span>
            </Link>
          ))}
        </div>
      ) : (
        <div className="card p-8 text-sm text-ink-2">No reports yet. The first is written once a launch week has been collected.</div>
      )}
      <p className="flex justify-end text-xs text-ink-3">
        <Attribution />
      </p>
    </div>
  );
}
