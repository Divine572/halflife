---
title: Data points
description: Every number halflife shows, what it means, where it comes from and when it's blank.
---

A dictionary of every value on screen. **Source** says where it comes from. **Blank when** says when it shows **-** or a locked state instead.

## Survival and mortality

| Data point | Where | Meaning | Source | Blank when |
|---|---|---|---|---|
| **Survival at day N** | Curve, tooltips | Share of tokens still alive N days after launch. | Kaplan-Meier on the followed sample, weighted for sampling | Day N is beyond the longest follow-up, no deaths yet, or fewer than 30 tokens are still at risk on day N |
| **Dead by day N** | Tiles, tables, lookup | 1 − survival at day N. N is 1, 7, 14 or 30. | Same | Same |
| **Median lifespan** | Tiles, tables | Day the survival curve first reaches 50% or less. | Same | No reliable curve yet (shown as **-**); *not reached* if the measured curve stays above 50% |
| **95% band** | Single-curve charts | Range that very likely contains the true survival. | Kaplan-Meier confidence interval | Hidden when several lines are shown |
| **Daily hazard** | Hazard chart | Deaths on day N ÷ tokens alive at the start of day N, weighted. | Followed sample | Fewer than 30 tokens at risk that day |
| **At risk (n)** | Tooltips | Followed tokens still alive and followed at the start of that day (real count). | Followed sample | Not applicable |
| **Deaths** | Footers, methodology | Confirmed deaths: 3 full days under the threshold. | Daily volume | Not applicable |
| **Sampled tokens / Followed / n** | Footers, tables | Real number of followed tokens in the group (not weighted). | Sample | Not applicable |
| **Max follow-up** | Reports | Longest observed age in the group, in days. | Sample | No lifecycles yet |

## Launch census

| Data point | Where | Meaning | Source |
|---|---|---|---|
| **New tokens per hour** | Census chart | Tokens whose first pool was created on a launchpad in that UTC hour. Complete hours only. | Every discovered pool (not sampled) |
| **New launchpad tokens / day** | Tile, launchpad pages | Average of the hourly counts × 24, over the observed window. | Same |
| **Share** | Leaderboard, tables | A launchpad's launches ÷ all launchpad launches. | Same |
| **Busiest / quietest hour** | Takeaways, reports | The hour with the most / fewest launches. | Same |
| **Hours covered / observed** | Footers, reports | Complete hours included in the census. | Same |
| **Pools recorded** | Dashboard header | All Solana pools seen by discovery, including AMM pools. | Discovery |
| **Tokens followed** | Dashboard header | Sampled tokens with a computed lifecycle. | Sample |

## Comparisons and models

| Data point | Where | Meaning |
|---|---|---|
| **χ² (chi-squared)** | Methodology, launchpad pages | Log-rank test statistic: bigger means the curves differ more. |
| **p-value** | Same | Chance of a difference at least this big if the launchpads were really identical. Below 0.05 is called *different*. |
| **Hazard ratio** | Methodology | How a launch factor multiplies daily death risk. 1.5 = 50% higher risk; 0.7 = 30% lower. |
| **95% CI (hazard ratio)** | Methodology | Plausible range for the hazard ratio. If it includes 1, the effect may be zero. |
| **C-index** | Methodology, lookup | How well the model ranks tokens by risk: 0.5 = coin flip, 1.0 = perfect. *Hold-out* is measured on the newest 20% of launches, which the model never saw. |
| **PH test p** | Methodology | Whether a factor's effect is steady over time. Under 0.01 is flagged. |
| **Drivers** | Lookup | The three launch factors that move a token's predicted risk the most, compared with an average launch. |

## Token lookup

| Data point | Meaning | Source |
|---|---|---|
| **Born** | Creation time of the token's earliest pool (UTC). | CoinGecko token pools |
| **Age** | Time since birth. | Computed |
| **Pools** | Number of Solana pools CoinGecko returns for the token (up to 20). | CoinGecko token pools |
| **First-hour volume** | USD volume in the first 60 minutes. | 15-minute OHLCV of launch-day pools |
| **Rest of launch day** | USD volume from the end of the first hour to midnight UTC. | Same |
| **Launch-day drawdown** | Largest fall from the running peak price on the launch day. | 15-minute OHLCV of the first pool |
| **Launched at** | Birth time and the time left in that UTC day. | Computed |
| **Mint / freeze authority** | Whether the deployer can still mint supply / freeze holders. | CoinGecko token info |
| **Recent daily volume** | USD volume per complete UTC day, up to 7 days, across the most liquid pools. | Daily OHLCV |
| **Status** | Dead if each of the last 3 complete days was under the threshold. | Daily OHLCV |

## Freshness

| Data point | Meaning |
|---|---|
| **Updated … UTC** | When the hourly rebuild last finished. |
| **Cohort since** | Start of collection. Only tokens born after it are followed. |
| **Data through** | Last complete UTC day in the survival data. |
| **Unlocks {date}** | First day a death can be confirmed. |

All values come from [CoinGecko](https://www.coingecko.com/en/api) onchain data. Percentages are rounded to whole numbers, except shares under 1%, which get one decimal. Lookup estimates never print 0% or 100%: they show *<1%* or *>99%*.
