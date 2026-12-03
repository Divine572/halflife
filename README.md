# Halflife

**Survival analysis for new Solana tokens.** Life tables, hazard rates and lifespans by launchpad and launch profile, built on CoinGecko onchain data.

Halflife answers one question: *how long do new Solana tokens actually live, and what predicts an early death?* It treats token launches the way actuaries treat a population, with Kaplan-Meier survival curves, hazard rates, and a Cox proportional hazards model, and it handles censoring properly, so tokens that are still alive are never counted as dead or as permanent survivors.

Built for the CoinGecko x Superteam **Long Tail** hackathon (Analytics, Data & Media track). All code was written from 1 Dec 2026.

> **Status: in progress.** Done so far: the CoinGecko client and endpoint verification (milestone 1), plus the data-collection design below. The dashboard, models and lookup are coming next. No numbers are published until they come from the pipeline.

## What it will ship

- **Dashboard**: survival curves, hazard rates and median lifespan, filterable by launchpad, launch week and launch profile.
- **Token lookup**: paste a Solana token address to get a plain-language survival estimate based on tokens with a similar launch profile.
- **Embeddable charts** for writers and newsletters.
- **Weekly report** on the cohort that launched that week.

## Definitions

| Term | Definition (configurable in `pipeline/config.py`) |
|---|---|
| Birth | `pool_created_at` of the token's first Solana pool |
| Death | Daily USD volume (summed across the token's pools) below `DEATH_VOLUME_USD` (default $1,000) for `DEATH_DAYS` consecutive days (default 3). Time of death = first day of that run. The partial UTC birth day can't start a death run. |
| Censoring | A token not yet dead at the last complete observed day is right-censored. It is never dropped and never counted as alive beyond what was observed. |
| Launchpad | Taken from the first pool's DEX id (e.g. `pump-fun`, `letsbonk-fun`, `meteora-dbc`, `raydium-launchlab`, `bags-fm`), mapped in `config/launchpads.json` |

## Data collection: why we collect at birth

The obvious approach is to backfill 90 days of launches with CoinGecko's onchain megafilter, sorted by pool creation time. **We measured that this approach is biased and don't use it.**

Pools returned by megafilter per 1-hour creation window (Solana, measured 3 Dec 2026):

| Pool age | Pools returned per 1h window |
|---|---|
| 2 to 72 hours | ~1,400 to 3,150 (varies by hour of day) |
| 7 days | ~200 |
| 14 to 90 days | ~25 to 40 |

Older windows keep only a small, surviving fraction of the pools that were created. A historical backfill would mostly sample survivors and overstate lifespans, which is the exact error this project exists to correct. So Halflife:

1. **Discovers every new Solana pool within its first hours** by polling megafilter (`sort=pool_created_at_desc`, `pool_created_hour_max`) and `new_pools`, while the index is still complete.
2. **Follows each sampled token by address** with pool OHLCV. Dead pools stay queryable by address even after they leave the discovery index.
3. **Defines the cohort as tokens whose first pool was created after collection started.** Tokens with earlier pools are left-truncated and excluded.

Solana sees roughly 40k to 75k new pools a day, so token follow-up uses a reproducible, hash-based stratified sample per launchpad, with sampling weights carried into every estimate.

## How CoinGecko API is used

| Endpoint | Used for |
|---|---|
| `GET /onchain/pools/megafilter` | Discovering new Solana pools by creation time (`networks=solana`, `sort=pool_created_at_desc`, `pool_created_hour_min/max`), and the index-retention measurement above |
| `GET /onchain/networks/solana/new_pools` | Incremental discovery of pools from the last 48h |
| `GET /onchain/networks/solana/pools/{address}/ohlcv/day` | Daily USD volume per pool, which drives the death and censoring logic |
| `GET /onchain/networks/solana/pools/{address}/ohlcv/hour` | First-24h launch covariates (first-hour volume, max drawdown) |
| `GET /onchain/networks/solana/tokens/{address}/info` | Mint and freeze authority status at launch, plus launchpad graduation details |
| `GET /onchain/networks/solana/tokens/{address}/pools` | All of a token's pools (earliest pool = birth; volume summed across pools) |

The client ([pipeline/cg_client.py](pipeline/cg_client.py)) has a token-bucket rate limiter (400 RPM default), exponential backoff on 429/5xx, an on-disk SQLite response cache so reruns cost nothing, and a per-run call counter by endpoint.

## How Solana is used

Every token in Halflife is a Solana SPL token, and every lifecycle is read from Solana DEX pools: pool creation onchain (birth), daily onchain swap volume (life and death), launchpad bonding curves and their graduation, and each token's **mint and freeze authority status**, an onchain property that shows whether the deployer can still mint more supply or freeze holders.

## Setup

Requires Python 3.11 to 3.13 and [uv](https://docs.astral.sh/uv/).

```bash
git clone https://github.com/Divine572/halflife.git
cd halflife
cp .env.example .env          # add your CoinGecko Pro API key
uv sync
uv run pytest                 # offline unit tests
uv run python -m pipeline.smoke_test   # live: hits each endpoint, saves samples to pipeline/fixtures/
```

## Repo layout

```
pipeline/     Python data pipeline (client, discovery, ingest, lifecycle, models, export)
pipeline/fixtures/  sample API responses captured by the smoke test
config/       launchpad mapping
data/public/  exported model outputs (committed sample so the site runs without a key)
web/          Next.js dashboard (coming)
```

---

Data from [CoinGecko](https://www.coingecko.com/en/api).
