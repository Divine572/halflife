---
title: Data freshness and coverage
description: When the data updates, what period it covers, and why some panels unlock later.
---

## How often things update

| Step | How often | What it does |
|---|---|---|
| Discovery | Every 15 minutes | Records every new Solana pool created since the last run. |
| Follow-up and models | Every hour, at 5 minutes past (UTC) | Fetches daily volume for the sampled tokens, recomputes deaths, survival curves, the launch census and the weekly reports. |
| Site | After each hourly run | The pages rebuild with the new numbers. |
| Token lookup | Live, on each request | Reads the token straight from CoinGecko. Responses can be cached for up to 5 minutes. |

The **Updated … UTC** time in the top bar is when the last hourly run finished. The Dashboard header shows:

- **Cohort since**: when collection started. Only tokens born after this are followed.
- **Pools recorded**: every Solana pool halflife has seen.
- **Tokens followed**: tokens in the survival sample with a computed lifecycle.
- **Data through**: the last *complete* UTC day in the survival data. Today is never included, because today's volume isn't final.

## Why some panels unlock later

A death is only confirmed after 3 full days of low volume following the launch day. Collection started on 30 Nov 2026, so the first death can be confirmed on **4 Dec 2026**. Until then, survival curves, hazard, cohort comparisons and mortality numbers show a locked state with a progress bar instead of a guess.

![Locked mortality section before the first confirmed deaths](../../../assets/screens/real-mortality-locked.png)

Longer horizons unlock as follow-up grows. "Dead by day 30" needs tokens that have been followed for 30 days, so it appears around the end of December. Until then those cells read **-** or *not yet observable*.

## What the launch census covers

The hourly launch charts count tokens whose first pool was on a **launchpad** (a bonding curve such as pump.fun, Meteora DBC or LaunchLab), and only **complete hours**. Tokens that first appeared directly on an AMM such as Raydium, Meteora or Orca are left out of the census, because they are often existing tokens migrating rather than new launches.

## Why there is no history before 30 Nov

CoinGecko's pool index keeps fewer and fewer old pools as they age: about 2,000 pools per hour of creation at up to 3 days old, about 200 at 7 days and about 30 at 14 to 90 days. A historical backfill would mostly contain survivors and make tokens look far longer-lived than they are. So halflife records tokens at birth and builds its history forward from there. The [Methodology page](/halflife/guide/methodology/) has the details.
