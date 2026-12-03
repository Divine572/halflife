---
title: Launchpads
description: Comparing launchpads, and reading a single launchpad's page.
---

## The Launchpads table

`/launchpads` lists every launchpad halflife tracks, one row each.

![Launchpads table with real data](../../../assets/screens/real-launchpads.png)

| Column | Meaning |
|---|---|
| **Launchpad** | Name and logo. Click to open its page. |
| **New tokens / day** | Average launches per day, from the census (every token, not just the sample). |
| **Share** | Share of all launchpad launches. Shares under 1% show one decimal. |
| **Dead by day 1** | Share of followed tokens dead one day after launch, at the default $1,000 threshold. |
| **Dead by day 7** | The same at day 7. |
| **Median lifespan** | Days until half are dead, or *not reached*. |
| **Followed** | Tokens from this launchpad in the survival sample. |

A **-** means the value isn't observable yet, or the launchpad has fewer than 30 followed tokens. The note under the table says so.

![Launchpads table with sample data](../../../assets/screens/sample-launchpads.png)

## A launchpad's page

`/launchpads/{name}`, for example `/launchpads/pump-fun`, focuses on one launchpad:

1. **Header**: logo, name, launches per day and share of all launchpad launches.
2. **Tiles**: median lifespan, dead by day 1, dead by day 7 and tokens followed.
3. **Survival curve**: this launchpad (in its colour) against all tokens (white). The takeaway says how its day-7 (or day-1) mortality compares with all launches.
4. **Daily hazard** for this launchpad.
5. **Is the difference real?**: a weighted log-rank test of this launchpad against the largest one. *Yes* means the difference is statistically significant (p < 0.05). *Not detectably* means the curves can't be told apart at the current sample size. *Not testable yet* means there aren't enough followed tokens or confirmed deaths (at least 30 tokens and 10 deaths). The largest launchpad's own page says it is the reference.
6. **Launches per hour** for this launchpad alone, with its busiest and quietest hours.

![A launchpad page with sample data](../../../assets/screens/sample-launchpad-detail.png)

Two locked states can replace the survival area:

- **Survival curves unlock {date}**: no confirmed deaths in the cohort yet (the same panel as on the Dashboard).
- **Too few followed tokens for a reliable curve**: the cohort has deaths, but this launchpad has fewer than 30 followed tokens. It shows the current count, and the sample grows every hour.

The tiles show **-** in both cases.

![A launchpad page with real data, before the first deaths](../../../assets/screens/real-launchpad-detail.png)

An address that isn't a known launchpad shows the not-found page. See [Error messages](/halflife/reference/errors/).

The list of launchpads, with the DEX ids behind them, is in [Launchpads covered](/halflife/reference/launchpads/).
