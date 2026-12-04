---
title: Key concepts
description: Birth, death, censoring, survival, hazard and the other ideas every halflife number rests on.
---

halflife uses survival analysis, the same family of methods used for life expectancy and clinical trials. You don't need any statistics to use it. These are the ideas you'll meet on every page.

## Birth

A token is **born** when its first Solana pool is created. halflife looks up all of a token's pools and takes the earliest. The **launchpad** is the platform that created that first pool (for example the pump.fun bonding curve).

## Death

A token is **dead** when its daily trading volume, summed across all its pools, stays below the **death threshold** for **3 consecutive UTC days**. The default threshold is **$1,000** a day.

- The **time of death** is the first day of that low-volume run.
- The launch day itself never counts towards a death. A token born at 23:50 has only ten minutes of trading that day, so a low launch day says nothing.
- A death can only be confirmed once all 3 days have finished. That's why nothing can be shown for the first few days after collection starts.

:::tip[Why volume?]
A token whose holders can no longer trade meaningful size is dead for practical purposes, even if its contract still exists. Volume is objective, onchain and available for every pool. Wash trading can make a dead token look alive, so treat halflife's death rates as a **lower bound**.
:::

## Death threshold

The $1,000 line is a choice, so halflife also computes every estimate at **$500** and **$5,000**. The Dashboard's **Death threshold** switch and the Methodology page's sensitivity table let you check whether a conclusion depends on it.

## Censoring

Most tokens in the data are still alive when the data is pulled. Their final lifespan is unknown: they might die tomorrow or trade for years. This is called **censoring**.

halflife counts a censored token as alive only **up to the last day it was known to be alive**, and no further. If it is part-way through a low-volume run that could still become a death, it counts as alive only up to the day before that run. Censored tokens are never thrown away (which would overstate deaths) and never treated as permanent survivors (which would overstate lifespans).

## Survival curve

The **survival curve** answers: *of the tokens born, what share is still alive N days after launch?* It starts at 100% on day 0 and steps down as tokens die. halflife uses the **Kaplan-Meier** estimator, the standard method when some lifespans are censored.

- "**Dead by day 7: 92%**" means survival at day 7 is 8%.
- Where follow-up is still short, the curve stops. halflife never extends it beyond what has been observed.
- A shaded **95% confidence band** appears when a single curve is shown: the true value very likely lies inside it.

## Median lifespan

The day at which the survival curve crosses **50%**: half of tokens are dead by then. If the curve has been measured and stays above half, it reads **not reached**. If there isn't a reliable curve yet, it shows **-**.

## Daily hazard

The **hazard** on day N is *the share of tokens alive at the start of day N that die on day N*. Survival tells you how many are left. Hazard tells you how dangerous each day is. A hazard that falls over time means tokens that survive the first days become much safer.

## Cohort

The **cohort** is every token born after halflife started collecting (30 Nov 2026). Tokens born earlier are excluded, because halflife didn't see their first days. A **launch-week cohort** is the tokens born in one week, used to see whether launches are getting healthier.

## Sampling and weights

Solana sees tens of thousands of launches a day. halflife counts **every** launch for the census charts, and follows a **sample** day by day for survival: 2% of pump.fun tokens and 10% of tokens from other launchpads. A token's address decides whether it's sampled, so the sample is reproducible and unbiased. Each sampled token is **weighted** by the inverse of its sampling rate, so pump.fun isn't under-represented in "all tokens". Sample sizes shown on screen (for example *n = 1,396*) are real token counts.

## Minimum sample sizes

| What | Minimum before it's shown |
|---|---|
| Any survival curve or table row | 30 followed tokens in the group |
| A day on a survival curve, or a *dead by day N* figure | 30 tokens still at risk on that day (old enough, and not yet dead) |
| A day on the hazard chart | 30 tokens at risk that day |
| Any survival number at all | 1 confirmed death in the cohort |
| Launchpad comparison tests (log-rank) | 10 confirmed deaths |
| Personalised lookup model (Cox) | 50 confirmed deaths with launch data |

## Launch profile

What a token looked like on its launch day: first-hour volume, volume for the rest of the launch day, the deepest drop from its peak price that day, the time it launched, and whether its mint and freeze authorities were still live. The lookup model uses only these launch-day facts, so a prediction never relies on information from after launch.
