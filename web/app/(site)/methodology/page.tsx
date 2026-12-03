import { Attribution } from "@/components/ChartFrame";
import { getAllSurvival, getMeta } from "@/lib/data";
import { fmtDate, usd } from "@/lib/format";

export const metadata = { title: "Methodology · Halflife" };

export default function Methodology() {
  const meta = getMeta();
  const results = getAllSurvival(meta);
  const d = meta?.definitions;
  const c = meta?.collection;
  const lr = results[d?.death_volume_usd ?? 1000]?.logrank;

  return (
    <article className="prose-invert max-w-3xl space-y-10 text-[#efefef]">
      <header>
        <h1 className="text-4xl font-semibold tracking-tight">Methodology</h1>
        <p className="mt-3 text-[#9c9c9c]">How every number on Halflife is defined, collected and estimated.</p>
      </header>

      <Section title="Definitions">
        <dl className="space-y-3">
          <Def term="Birth">The creation time of the token&apos;s first Solana pool.</Def>
          <Def term="Death">
            Daily USD volume, summed across all of the token&apos;s Solana pools, below {d ? usd(d.death_volume_usd) : "the threshold"} for{" "}
            {d?.death_days ?? 3} consecutive UTC days. The time of death is the first day of that run. The launch day is partial
            (a token born at 23:50 has ten minutes of trading), so it can never start a death run.
          </Def>
          <Def term="Censoring">
            A token that has not died by the last complete observed day is right-censored: it counts as alive only through the last day
            we know it was alive. If it is part-way through a low-volume run that could still become a death, it counts as alive only up
            to the day before that run. Censored tokens are never dropped and never counted as survivors beyond what was observed.
          </Def>
          <Def term="Launchpad">The DEX of the token&apos;s first pool, e.g. pump.fun bonding curve, Meteora DBC, LaunchLab.</Def>
        </dl>
      </Section>

      <Section title="Data collection, and why there is no historical backfill">
        <p>
          CoinGecko&apos;s onchain megafilter lists pools by creation time, but the older a creation window is, the fewer of its pools it still
          returns. We measured about 1,400 to 3,150 pools per hour of creation at up to 72 hours old, about 200 at 7 days and about 25 to 40 at 14 to 90
          days. A 90-day backfill would mostly sample survivors and overstate lifespans.
        </p>
        <p>
          So Halflife records every new Solana pool within its first hours, while the index is complete, and follows tokens by
          address afterwards (dead pools stay queryable). The cohort is every token whose first pool was created after collection
          started{c?.cohort_start ? ` (${fmtDate(c.cohort_start)})` : ""}. Tokens whose pools began earlier are excluded.
        </p>
        <p>
          Solana sees tens of thousands of new pools a day, so detailed follow-up uses a reproducible stratified sample: a hash of
          each token address decides inclusion, at a rate set by launchpad
          {meta ? ` (pump.fun ${(meta.sampling.rates_by_first_dex["pump-fun"] ?? meta.sampling.default_rate) * 100}%, others ${meta.sampling.default_rate * 100}%)` : ""}.
          Every estimate is weighted by the inverse sampling rate. Displayed sample sizes are real token counts.
        </p>
      </Section>

      <Section title="Estimation">
        <ul className="list-disc space-y-2 pl-5">
          <li>Kaplan-Meier survival curves with 95% confidence bands, weighted by inverse sampling probability.</li>
          <li>Daily hazard: the share of tokens alive at the start of a day that die that day.</li>
          <li>Survival at a day is shown only while tokens are still being followed at that age. Beyond the longest follow-up it is marked as not yet observable, never carried forward.</li>
          <li>Groups with fewer than {d?.min_group_n ?? 30} tokens are not estimated.</li>
        </ul>
      </Section>

      <Section title="Sensitivity">
        <p>
          The dashboard lets you switch the death threshold between {d?.sensitivity_thresholds_usd.map(usd).join(", ") ?? "several values"} of daily volume, so you
          can check how much the headline numbers depend on that choice.
        </p>
      </Section>

      <Section title="Launchpad differences (log-rank test)">
        {lr?.available ? (
          <p>
            Multivariate log-rank across {lr.groups.length} launchpads: χ² = {lr.statistic.toFixed(1)}, df = {lr.df}, p = {lr.p.toExponential(2)}.
          </p>
        ) : (
          <p className="text-[#9c9c9c]">Not yet available: {lr && !lr.available ? lr.reason : "no lifecycles computed yet"}.</p>
        )}
      </Section>

      <Section title="Limitations">
        <ul className="list-disc space-y-2 pl-5">
          <li>Follow-up is short: the cohort began in late November 2026, so long-horizon survival (day 30) is not yet observable.</li>
          <li>Wash-traded volume can make a dead token look alive. Volume-based death is a lower bound on mortality.</li>
          <li>Pools missed during collector downtime would be absent. Collector runs and late-indexed pools are logged.</li>
        </ul>
      </Section>

      <p className="text-xs text-[#9c9c9c]">
        <Attribution />
      </p>
    </article>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3 leading-relaxed">
      <h2 className="text-xl font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function Def({ term, children }: { term: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="font-medium">{term}</dt>
      <dd className="text-[#c2c2c2]">{children}</dd>
    </div>
  );
}
