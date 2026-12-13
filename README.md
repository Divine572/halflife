# halflife

**How long do new Solana tokens actually live?** halflife answers that the way an actuary would: Kaplan-Meier survival curves, daily hazard rates and a Cox proportional hazards model for every token launched on a Solana launchpad. Still-alive tokens are censored properly, and every number comes from CoinGecko onchain data.

Built for the CoinGecko x Superteam **Long Tail** hackathon (Analytics, Data & Media track). All code was written from 1 Dec 2026.

![Dashboard](.github/assets/dashboard.png)

**Live app:** [halflife-rosy.vercel.app](https://halflife-rosy.vercel.app) · **User guide:** [halflife-docs.vercel.app](https://halflife-docs.vercel.app/): every screen, data point, empty state and error message, with screenshots.

## What it has found so far

Live figures on 13 Dec 2026, two weeks into collection. The site updates every hour.

| | |
|---|---|
| Solana pools recorded | 658,989 |
| New launchpad tokens per day | about 42,700, 94% of them on pump.fun |
| Tokens followed from launch | 17,421, with 13,147 confirmed deaths |
| Dead by day 1 | **99%** |
| Median lifespan | **1 day** |

- **Where a token launches barely matters, with one exception.** On pump.fun, Meteora DBC, letsbonk.fun, Bags, LaunchLab and stonk.fun, 97 to 99% of tokens are dead by day 1. Tokens launched straight into a Raydium pool do much better: 75% are dead by day 1 (log-rank χ² = 191 against pump.fun, p < 0.0001). Orca (85%) and PumpSwap (97%) also differ significantly from pump.fun. Bags, LaunchLab, letsbonk.fun, Meteora and Meteora DBC can't yet be told apart from it.
- **Launch day predicts survival.** In the Cox model, volume for the rest of the launch day is the strongest launch-day predictor (p < 10⁻³³): the more a token trades after its first hour, the lower its death risk. Launching on Raydium or Orca also cuts daily death risk by about 40% (hazard ratios 0.59 and 0.61). A strong launch such as SATOSHI (first hour $239k, a 3% price drop) still had an 86% chance of being dead by day 1, against over 99% for a typical token. It was still alive 9 days later.
- **"Dead by day 7" is still blank on purpose.** So few tokens survive day 1 that fewer than 30 have yet reached a week old, the minimum halflife needs before it shows a figure.

## What's in it

| Page | What it shows |
|---|---|
| **Dashboard** (`/`) | Median lifespan, 7-day mortality, launch rate and launchpad share. Survival curves by launchpad (with logos on the lines; click a launchpad to hide it), daily hazard and launch-week cohorts. The death threshold switches between $500, $1,000 and $5,000. The hourly launch census is zoomable: 24h / 3d / 7d / All buttons, drag across the chart, or resize the window with the handles of an overview strip. |
| **Launchpads** (`/launchpads`, `/launchpads/[id]`) | Launches per day, share, day-1 and day-7 mortality and median lifespan for pump.fun, Meteora DBC, stonk.fun, LaunchLab, letsbonk.fun, Bags, PumpSwap, Meteora, Raydium and Orca. Each launchpad has a page with its own survival curve against all launches, hazard, a log-rank test against pump.fun ("Is the difference real?") and zoomable hourly launches. |
| **Lookup** (`/lookup`) | Paste any Solana token address. halflife reads the token's launch day live from CoinGecko (first-hour volume, rest-of-day volume, drawdown, launch time, authorities) and estimates its chance of being dead by day 1, 7, 14 and 30 with the Cox model. It names the three factors that move the estimate most, in plain English, and shows whether the token is dead now from its recent daily volume. If the model isn't fitted yet it falls back to its launchpad's curve, and it says which it used. |
| **Reports** (`/reports`) | One note per launch week, generated from the data only: launches, launchpad mix, busiest hour, mortality and week-on-week changes. Each report can be downloaded as Markdown (`/api/reports/[week]`). |
| **Embeds** (`/embed/{survival,hazard,cohorts,births,share}`) | Every chart has an Embed button that gives an iframe snippet for writers and newsletters. `?threshold=` picks the death threshold. |
| **Methodology** (`/methodology`) | Definitions, the collection design, a sensitivity table across thresholds, pairwise log-rank tests, and Cox diagnostics: hazard ratios with CIs, training and hold-out C-index, and Schoenfeld PH tests. |

Nothing is estimated before the data supports it. Survival curves stay locked until the first death can be confirmed. Groups under 30 tokens aren't estimated, and every curve, *dead by day N* figure and lookup estimate stops at the first day with fewer than 30 tokens still at risk. Survival past the longest follow-up is shown as "not yet observable", never carried forward.

| | |
|---|---|
| ![Token lookup](.github/assets/lookup.png) | ![Zoomable launch census](.github/assets/census.png) |
| ![Launchpads](.github/assets/launchpads.png) | ![Weekly report](.github/assets/report.png) |

## Definitions

| Term | Definition (configurable in `pipeline/config.py`) |
|---|---|
| Birth | `pool_created_at` of the token's first Solana pool |
| Death | Daily USD volume (summed across the token's pools) below $1,000 for 3 consecutive UTC days. Time of death = first day of that run. The partial launch day can't start a death run. |
| Censoring | A token not dead by the last complete day counts as alive only through the last day it was known alive. If it is part-way through a low-volume run, it counts as alive only up to the day before that run. Censored tokens are never dropped. |
| Launchpad | The DEX of the token's first pool, mapped in [config/launchpads.json](config/launchpads.json) |

## Why we collect at birth instead of backfilling

The obvious approach is to backfill 90 days of launches from CoinGecko's megafilter, sorted by pool creation time. **We measured that this is biased and don't use it.**

| Pool age | Pools megafilter returns per 1h creation window (Solana, measured 3 Dec 2026) |
|---|---|
| 2 to 72 hours | ~1,400 to 3,150 |
| 7 days | ~200 |
| 14 to 90 days | ~25 to 40 |

Older windows keep only a small, surviving fraction of the pools that were created. A historical backfill would mostly sample survivors and overstate lifespans, which is the exact error this project exists to correct. So halflife:

1. **Records every new Solana pool within its first hours.** A collector runs every 15 minutes (`megafilter`, `sort=pool_created_at_desc`, fractional `pool_created_hour_min/max` windows), while the index is still complete. At start it backfills the last 66 hours, which are still complete, and the backfill resumes where it stopped after a restart.
2. **Follows sampled tokens by address** with daily pool OHLCV. Dead pools stay queryable by address after they leave the discovery index.
3. **Defines the cohort as tokens born after collection started.** Tokens with earlier pools are left-truncated and excluded.

Solana sees 40k to 75k new pools a day, so follow-up uses a reproducible hash-based stratified sample (pump.fun 2%, other launchpads 10%). Every estimate is weighted by the inverse sampling rate. Launch counts on the census charts cover every token, not just the sample.

## Models

- **Kaplan-Meier**, weighted, with 95% confidence bands. Daily hazard = deaths / tokens at risk at the start of the day.
- **Log-rank tests**: multivariate across launchpads, plus each launchpad against the largest. They use real token counts, not sampling weights: each launchpad is sampled at one fixed rate, and counting a sampled token as 10 or 50 tokens would overstate the evidence.
- **Cox proportional hazards** (lifelines, ridge penalty 0.01, robust SEs, sampling weights). Covariates use the launch UTC day only, so there's no lookahead: log first-hour volume, log launch-day volume, launch-day drawdown from the running peak of candle highs, hours alive on the launch day, mint and freeze authority status, launch hour (sine and cosine), weekend, and launchpad. A Schoenfeld test checks proportional hazards, and the model stratifies on launchpad if the launchpad terms fail it. Deaths are counted per day and most tokens die on the same day, so the baseline survival uses the discrete-time Kalbfleisch-Prentice estimator rather than lifelines' continuous-time Breslow one, which would put day-1 survival near 37% instead of about 1%. It is validated on the newest 20% of launches, held out from fitting. The lookup's TypeScript prediction ([web/lib/cox.ts](web/lib/cox.ts)) mirrors the Python one.

## How the CoinGecko API is used

| Endpoint | Used for |
|---|---|
| `GET /onchain/pools/megafilter` | Discovering new Solana pools by creation time, the 66h backfill, and the index-retention measurement above |
| `GET /onchain/networks/solana/new_pools` | Endpoint verification in the smoke test (discovery uses megafilter, which paginates deeper) |
| `GET /onchain/networks/solana/pools/{pool}/ohlcv/day` | Daily USD volume per pool, which drives death and censoring (`token=` picks the side, `include_empty_intervals`, `before_timestamp` pagination) |
| `GET /onchain/networks/solana/pools/{pool}/ohlcv/minute?aggregate=15` | Launch-day covariates in the pipeline (first-hour volume, drawdown), and live in the lookup |
| `GET /onchain/networks/solana/tokens/{address}/info` | Mint and freeze authority status, launchpad details |
| `GET /onchain/networks/solana/tokens/{address}/pools` | Finding a token's earliest pool (its true birth) and summing volume across pools, in the pipeline and the lookup |

The Python client ([pipeline/cg_client.py](pipeline/cg_client.py)) has a token-bucket rate limiter (400 RPM), retries with backoff on 408, 429 and 5xx, an on-disk response cache, and per-run call counts by endpoint. The site's lookup calls CoinGecko server-side only ([web/lib/coingecko.ts](web/lib/coingecko.ts)), so the key never reaches the browser.

## How Solana is used

Every token in halflife is a Solana SPL token, and every lifecycle is read from Solana DEX pools: pool creation (birth), daily swap volume (life and death), launchpad bonding curves (pump.fun, Meteora DBC, LaunchLab, letsbonk.fun, Bags, stonk.fun) and each token's **mint and freeze authority**, an onchain property that shows whether the deployer can still mint supply or freeze holders.

## Architecture

```
 CoinGecko onchain API
        │
        ▼
 collector (every 15 min) ──► SQLite (pools, tokens)          Vultr VPS, systemd
        │
 publish (hourly): ingest daily + 15m OHLCV ─► lifecycles ─► KM / log-rank / Cox ─► web/data/*.json ─► git push
                                                                                         │
                                                                                         ▼
                                                                   Next.js site (static pages + /api/lookup)
```

The site is static apart from the lookup API: it reads the committed JSON in `web/data/`, so it builds and runs without a database or API key.

## Run it

Requires Python 3.11 to 3.13 with [uv](https://docs.astral.sh/uv/), and Node 20+.

```bash
git clone https://github.com/Divine572/halflife.git && cd halflife
cp .env.example .env                       # add your CoinGecko Pro API key
uv sync
uv run pytest                              # offline unit tests

# pipeline
uv run python -m pipeline.collect --ensure-backfill 66 --loop --interval 900   # collector
uv run python -m pipeline.ingest           # follow sampled tokens, build lifecycles
uv run python -m pipeline.export           # models -> web/data/*.json, weekly reports

# site
cd web && npm install
echo "COINGECKO_API_KEY=..." > .env.local  # only needed for the live lookup
npm run dev                                # http://localhost:3000
```

**Server.** The collector runs as the systemd service `halflife-collector`. A `halflife-publish.timer` runs [scripts/publish.sh](scripts/publish.sh) hourly: pull, ingest, export, commit `web/data`, push. The deploy (for example Vercel with root directory `web`) rebuilds on each push.

## Repo layout

```
pipeline/            collector, ingest, lifecycle, features, models, cox, export, report (+ tests/)
config/              launchpad mapping
scripts/publish.sh   hourly ingest -> export -> push
web/                 Next.js 16 site (App Router, Tailwind v4, Recharts)
web/data/            exported model outputs and weekly reports (committed)
docs/                user guide (Starlight), deployed on Vercel as its own project
web/public/logos/    launchpad logos (from CoinGecko listings and the launchpads' own sites)
```

## License

[Apache 2.0](LICENSE).

---

Data from [CoinGecko](https://www.coingecko.com/en/api). Launchpad logos are the property of their owners.
