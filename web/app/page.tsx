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
        <div className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-xs text-ink-2">
          <span className="h-1.5 w-1.5 rounded-full bg-brand" />
          Survival analysis · Solana token launches
        </div>
        <h1 className="text-4xl font-semibold leading-[1.05] tracking-tight sm:text-6xl">
          How long do new Solana tokens{" "}
          <span className="bg-gradient-to-r from-brand to-brand-2 bg-clip-text text-transparent">actually live?</span>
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
