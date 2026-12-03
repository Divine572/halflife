import { SolanaMark } from "@/components/brand";
import { Dashboard } from "@/components/Dashboard";
import { firstDeathObservable, getAllSurvival, getCensus, getMeta } from "@/lib/data";
import { fmtDate } from "@/lib/format";

export default function Home() {
  const meta = getMeta();
  const results = getAllSurvival(meta);
  const census = getCensus();
  const c = meta?.collection;
  return (
    <div className="space-y-10">
      <header className="max-w-3xl space-y-4">
        <div className="flex items-center gap-3 text-[13px] text-ink-2">
          <span className="flex items-center gap-2 font-medium text-ink">
            <SolanaMark size={16} />
            Solana
          </span>
          <span className="h-3.5 w-px bg-line-strong" />
          <span>Token launch mortality</span>
        </div>
        <h1 className="text-4xl font-semibold leading-[1.05] tracking-[-0.035em] sm:text-[56px]">
          How long do new Solana tokens actually live?
        </h1>
        <p className="text-base leading-relaxed text-ink-2 sm:text-lg">
          Actuarial life tables for token launches. Every token is followed from its first pool, still-alive tokens are
          censored properly, and every number traces back to CoinGecko onchain data.
        </p>
        {c && (
          <dl className="flex flex-wrap gap-x-6 gap-y-2 pt-1 text-xs text-ink-3">
            <Fact k="Cohort since" v={fmtDate(c.cohort_start)} />
            <Fact k="Pools recorded" v={c.pools_discovered.toLocaleString()} />
            <Fact k="Tokens followed" v={c.tokens_sampled.toLocaleString()} />
            <Fact k="Data through" v={meta?.obs_end ? fmtDate(meta.obs_end) : "pending"} />
          </dl>
        )}
      </header>
      <Dashboard meta={meta} results={results} census={census} unlockDate={firstDeathObservable(meta)} />
    </div>
  );
}

function Fact({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex gap-1.5">
      <dt>{k}</dt>
      <dd className="num text-ink-2">{v}</dd>
    </div>
  );
}
