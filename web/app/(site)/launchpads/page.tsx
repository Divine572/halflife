import Link from "next/link";
import { Attribution } from "@/components/ChartFrame";
import { getCensus, getMeta, getSurvival } from "@/lib/data";
import { medianText, pct } from "@/lib/format";
import { launchpadIndex } from "@/lib/launchpads";
import { LaunchpadLogo } from "@/components/LaunchpadLogo";

export const metadata = { title: "Launchpads · halflife" };

export default function LaunchpadsPage() {
  const meta = getMeta();
  const survival = getSurvival(meta?.definitions.death_volume_usd ?? 1000);
  const rows = launchpadIndex(getCensus(), survival);
  return (
    <div className="space-y-8">
      <header className="max-w-2xl space-y-3">
        <h1 className="text-4xl font-semibold tracking-[-0.035em]">Launchpads</h1>
        <p className="leading-relaxed text-ink-2">
          Where Solana tokens are born, and how long they last there. Launch counts cover every token; survival uses the followed sample.
        </p>
      </header>
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <thead>
            <tr className="border-b border-line text-left text-[11px] uppercase tracking-[0.1em] text-ink-3">
              <th className="px-5 py-3 font-medium">Launchpad</th>
              <th className="px-5 py-3 text-right font-medium">New tokens / day</th>
              <th className="px-5 py-3 text-right font-medium">Share</th>
              <th className="px-5 py-3 text-right font-medium">Dead by day 1</th>
              <th className="px-5 py-3 text-right font-medium">Dead by day 7</th>
              <th className="px-5 py-3 text-right font-medium">Median lifespan</th>
              <th className="px-5 py-3 text-right font-medium">Followed</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const s = r.survival && !r.survival.insufficient ? r.survival : null;
              return (
                <tr key={r.slug} className="border-b border-line last:border-0 hover:bg-white/[0.02]">
                  <td className="px-5 py-3">
                    <Link href={`/launchpads/${r.slug}`} className="flex items-center gap-2.5 text-ink hover:underline">
                      <LaunchpadLogo label={r.label} size={24} />
                      {r.label}
                    </Link>
                  </td>
                  <td className="num px-5 py-3 text-right text-ink-2">{r.census?.per_day?.toLocaleString() ?? "-"}</td>
                  <td className="num px-5 py-3 text-right text-ink-2">{r.census ? pct(r.census.share, r.census.share < 0.01 ? 1 : 0) : "-"}</td>
                  <td className="num px-5 py-3 text-right">{s?.s_at?.["1"] != null ? pct(1 - s.s_at["1"]!) : <span className="text-ink-3">-</span>}</td>
                  <td className="num px-5 py-3 text-right">{s?.s_at?.["7"] != null ? pct(1 - s.s_at["7"]!) : <span className="text-ink-3">-</span>}</td>
                  <td className="num px-5 py-3 text-right">{medianText(s) ?? <span className="text-ink-3">-</span>}</td>
                  <td className="num px-5 py-3 text-right text-ink-3">{r.survival?.n?.toLocaleString() ?? 0}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="flex justify-between text-xs text-ink-3">
        <span>&quot;-&quot; = not yet observable: fewer than {meta?.definitions.min_group_n ?? 30} followed tokens, or too few old enough to measure. Survival columns use the {meta ? `$${meta.definitions.death_volume_usd.toLocaleString()}` : "default"} death threshold.</span>
        <Attribution />
      </p>
    </div>
  );
}
