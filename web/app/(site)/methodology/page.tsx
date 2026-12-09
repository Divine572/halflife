import { Attribution } from "@/components/ChartFrame";
import { LaunchpadLogo } from "@/components/LaunchpadLogo";
import coxJson from "@/data/cox.json";
import type { CoxModel } from "@/lib/cox";
import { getAllSurvival, getMeta } from "@/lib/data";
import { fmtDate, fmtP, medianText, pct, pEq, usd } from "@/lib/format";

const COVARIATES: Record<string, string> = {
  log_first_hour_volume: "log(1 + USD volume in the first hour)",
  log_birthday_volume: "log(1 + USD volume on the launch day)",
  birthday_drawdown: "Launch-day drawdown from peak (0 to 1)",
  birthday_hours: "Hours of the launch day the token existed",
  mint_live: "Mint authority still live",
  mint_unknown: "Mint authority unknown",
  freeze_live: "Freeze authority still live",
  freeze_unknown: "Freeze authority unknown",
  hour_sin: "Launch hour (UTC), sine",
  hour_cos: "Launch hour (UTC), cosine",
  weekend: "Launched on a weekend",
};
const covName = (n: string) => COVARIATES[n] ?? (n.startsWith("lp_") ? `Launchpad: ${n.slice(3)}` : n);

export const metadata = { title: "Methodology · halflife" };

export default function Methodology() {
  const meta = getMeta();
  const results = getAllSurvival(meta);
  const d = meta?.definitions;
  const c = meta?.collection;
  const lr = results[d?.death_volume_usd ?? 1000]?.logrank;
  const cox = coxJson as CoxModel;
  const thresholds = d?.sensitivity_thresholds_usd ?? [500, 1000, 5000];

  return (
    <article className="prose-invert max-w-3xl space-y-10 text-ink">
      <header>
        <h1 className="text-4xl font-semibold tracking-tight">Methodology</h1>
        <p className="mt-3 text-ink-2">How every number on halflife is defined, collected and estimated.</p>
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
          So halflife records every new Solana pool within its first hours, while the index is complete, and follows tokens by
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

      <Section title="Sensitivity to the death threshold">
        <p>
          The threshold is a choice, so every estimate is recomputed at {thresholds.map(usd).join(", ")} of daily volume. The dashboard can switch
          between them. If the conclusions hold at all three, they don&apos;t depend on the choice.
        </p>
        <Table head={["Threshold", "Followed", "Deaths", "Dead by day 1", "Dead by day 7", "Median lifespan"]}>
          {thresholds.map((t) => {
            const o = results[t]?.overall;
            const ok = o && !o.insufficient;
            return (
              <tr key={t} className="border-b border-line last:border-0">
                <td className="py-2.5">{usd(t)}{t === d?.death_volume_usd && <span className="ml-2 text-xs text-ink-3">default</span>}</td>
                <td className="num py-2.5 text-right text-ink-2">{o?.n?.toLocaleString() ?? 0}</td>
                <td className="num py-2.5 text-right text-ink-2">{o?.events?.toLocaleString() ?? 0}</td>
                <td className="num py-2.5 text-right">{ok && o.s_at?.["1"] != null ? pct(1 - o.s_at["1"]!) : "-"}</td>
                <td className="num py-2.5 text-right">{ok && o.s_at?.["7"] != null ? pct(1 - o.s_at["7"]!) : "-"}</td>
                <td className="num py-2.5 text-right">{ok ? (medianText(o) ?? "-") : "-"}</td>
              </tr>
            );
          })}
        </Table>
      </Section>

      <Section title="Launchpad differences (log-rank test)">
        {lr?.available ? (
          <>
            <p>
              Multivariate log-rank across {lr.groups.length} launchpads: χ² = {lr.statistic.toFixed(1)}, df = {lr.df}, {pEq(lr.p)}. Pairwise tests compare each
              launchpad with the largest, {lr.reference}. Tests use real token counts, not sampling weights: each launchpad is sampled at one fixed rate, so its sample is already representative and weights would only inflate the evidence.
            </p>
            <Table head={["Launchpad", `vs ${lr.reference}`, "χ²", "p"]}>
              {lr.pairwise.map((x) => {
                const other = x.a === lr.reference ? x.b : x.a;
                return (
                  <tr key={other} className="border-b border-line last:border-0">
                    <td className="py-2.5"><span className="flex items-center gap-2.5"><LaunchpadLogo label={other} size={18} />{other}</span></td>
                    <td className="py-2.5 text-right text-ink-2">{x.p < 0.05 ? "Different (p < 0.05)" : "No clear difference"}</td>
                    <td className="num py-2.5 text-right text-ink-2">{x.statistic.toFixed(1)}</td>
                    <td className="num py-2.5 text-right">{fmtP(x.p)}</td>
                  </tr>
                );
              })}
            </Table>
          </>
        ) : (
          <p className="text-ink-2">Not yet available: {lr && !lr.available ? lr.reason : "no lifecycles computed yet"}.</p>
        )}
      </Section>

      <Section title="Token lookup: Cox proportional hazards model">
        <p>
          The lookup estimates a token&apos;s survival from what was knowable on its launch day only (nothing after it, so no lookahead): a weighted Cox model
          with a small ridge penalty and robust standard errors. Proportional hazards are checked with a Schoenfeld residual test, and the model
          stratifies on launchpad when the launchpad terms fail it. Deaths are counted per day and most tokens die on the same day, so the
          baseline survival uses the discrete-time Kalbfleisch-Prentice estimator, which agrees with Kaplan-Meier when covariates are equal. As
          with the curves, no estimate is given for a day with fewer than 30 tokens still at risk. Predictive accuracy is measured on the most
          recent 20% of launches, held out from fitting.
        </p>
        {cox.available ? (
          <>
            <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-4">
              <Stat label="Tokens / deaths" value={`${cox.n.toLocaleString()} / ${cox.events.toLocaleString()}`} />
              <Stat label="C-index (training)" value={cox.c_index_train.toFixed(3)} />
              <Stat label="C-index (hold-out)" value={cox.holdout ? cox.holdout.c_index.toFixed(3) : "-"} hint={cox.holdout ? `${cox.holdout.n_test.toLocaleString()} newest launches` : "Too few hold-out deaths"} />
              <Stat label="Baseline" value={cox.strata ? "By launchpad" : "Shared"} hint={cox.stratified_because_ph_failed ? "Stratified: PH test failed" : "PH holds for launchpad"} />
            </div>
            <Table head={["Covariate", "Hazard ratio", "95% CI", "p", "PH test p"]}>
              {cox.coefficients.map((c) => {
                const ph = cox.ph_test.find((x) => x.covariate === c.name);
                return (
                  <tr key={c.name} className="border-b border-line last:border-0">
                    <td className="py-2.5">{covName(c.name)}</td>
                    <td className={`num py-2.5 text-right ${c.p < 0.05 ? "text-ink" : "text-ink-3"}`}>{c.hr.toFixed(2)}</td>
                    <td className="num py-2.5 text-right text-ink-2">{c.hr_lo.toFixed(2)} to {c.hr_hi.toFixed(2)}</td>
                    <td className="num py-2.5 text-right text-ink-2">{fmtP(c.p)}</td>
                    <td className={`num py-2.5 text-right ${ph && ph.p < cox.ph_alpha ? "text-[#eb6263]" : "text-ink-2"}`}>{ph ? fmtP(ph.p) : "-"}</td>
                  </tr>
                );
              })}
            </Table>
            <p className="text-sm text-ink-3">
              A hazard ratio above 1 means a higher daily risk of death. Numeric covariates are centred on the sample mean. PH test p-values under{" "}
              {cox.ph_alpha} are flagged.
            </p>
          </>
        ) : (
          <div className="rounded-xl border border-line bg-surface p-5 text-sm text-ink-2">
            Not fitted yet: {cox.reason} (currently {cox.events ?? 0}). Until it is, the lookup shows the token&apos;s launchpad survival curve. Covariates once fitted:
            <ul className="mt-3 grid gap-x-6 gap-y-1 sm:grid-cols-2">
              {Object.values(COVARIATES).map((v) => (
                <li key={v} className="text-ink-3">{v}</li>
              ))}
              <li className="text-ink-3">Launchpad (one indicator per launchpad with ≥ 30 tokens)</li>
            </ul>
          </div>
        )}
      </Section>

      <Section title="Limitations">
        <ul className="list-disc space-y-2 pl-5">
          <li>Follow-up is short: the cohort began in late November 2026, so long-horizon survival (day 30) is not yet observable.</li>
          <li>Wash-traded volume can make a dead token look alive. Volume-based death is a lower bound on mortality.</li>
          <li>Pools missed during collector downtime would be absent. Collector runs and late-indexed pools are logged.</li>
        </ul>
      </Section>

      <p className="text-xs text-ink-2">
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

function Table({ head, children }: { head: string[]; children: React.ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-line bg-surface px-5">
      <table className="w-full min-w-[520px] text-sm">
        <thead>
          <tr className="border-b border-line text-[11px] uppercase tracking-[0.1em] text-ink-3">
            {head.map((h, i) => (
              <th key={h} className={`py-3 font-medium ${i === 0 ? "text-left" : "text-right"}`}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="bg-surface p-4">
      <div className="text-xs text-ink-2">{label}</div>
      <div className="num mt-2 text-xl font-medium text-ink">{value}</div>
      {hint && <div className="mt-1 text-xs text-ink-3">{hint}</div>}
    </div>
  );
}

function Def({ term, children }: { term: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="font-medium">{term}</dt>
      <dd className="text-ink-2">{children}</dd>
    </div>
  );
}
