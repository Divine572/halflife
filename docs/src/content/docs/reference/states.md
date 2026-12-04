---
title: Empty, locked and loading states
description: What every part of halflife looks like before data exists, while loading, and when data is too thin.
---

halflife would rather show nothing than show a number it can't stand behind. This page lists every non-normal state, why it happens and when it goes away.

## How to read blank values

| You see | It means |
|---|---|
| **-** | The value can't be measured yet: no confirmed deaths, too few tokens in the group, or that horizon (say, day 30) is longer than the follow-up so far. |
| *not reached* | Median lifespan: the curve has been measured and is still above 50%, so the median is longer than the follow-up. This is a real result, not missing data. When there's no reliable curve yet, the median shows **-** instead. |
| *n/a* | A percentage that can't be computed. |
| *Not observable yet* | The specific horizon needs longer follow-up. |
| *unknown at launch* | Lookup: authority status can't be known for a past launch day. |
| *no trades* | Lookup: the token had no trades on its launch day, so there's no drawdown. |

## State catalogue

### Dashboard

| Part | State | Trigger | Clears when |
|---|---|---|---|
| Mortality tiles | **-** with *Unlocks {date}* | No confirmed deaths in the cohort | The first deaths are confirmed |
| Mortality section | Locked panel with progress bar | No confirmed deaths | The first deaths are confirmed |
| Survival curve | Launchpad missing from the chart | That launchpad has fewer than 30 followed tokens | It reaches 30 |
| Survival curve | Chip greyed out, reading *too few yet* | Fewer than 30 of that launchpad's tokens are old enough to measure day 1 | Enough of its tokens age past day 1 |
| Survival curve | Lines end early, with a dot on each day | The curve stops at the first day with fewer than 30 tokens still at risk | Follow-up grows |
| Hazard | Bars stop early | Fewer than 30 tokens at risk on later days | Follow-up grows |
| Hazard | *Not enough tokens at risk yet* | Fewer than 30 at risk on any day | Follow-up grows |
| Cohorts | *One cohort so far* | Fewer than two launch weeks with 30+ followed tokens | The second week fills |
| Census tiles | **-** | No complete hour collected yet | The first complete hour |
| Launch census | *No census data yet* | No complete hour collected yet | The first complete hour |
| Any takeaway | *Not enough data yet to draw a conclusion.* | The chart has data, but too little for a sentence | More data |

![Locked Mortality section](../../../assets/screens/real-mortality-locked.png)

### Launchpads

| Part | State | Trigger |
|---|---|---|
| Table cells | **-** | Not observable yet, or fewer than 30 followed tokens |
| Launchpad page | *Survival curves unlock {date}* | No confirmed deaths in the cohort |
| Launchpad page | *Too few followed tokens for a reliable curve* | Deaths exist, but this launchpad has fewer than 30 followed tokens |
| Is the difference real? | *Not testable yet* | Too few tokens or fewer than 10 deaths |

### Token lookup

| State | Looks like |
|---|---|
| Empty | The search box and introduction only. The **Analyse token** button is disabled until you type something. |
| Loading | The button reads **Analysing…** and grey placeholder cards appear. |
| Error | A red banner. See [Error messages](/reference/errors/). |
| No estimate | *No estimate yet.* in the estimate panel; the launch profile and status are still live. |
| Launchpad fallback | The observed curve of the token's launchpad, with no drivers. |
| Launch day in progress | *· launch day in progress* in the profile title, and a note that the estimate will change. |
| Brand-new token | *No complete days since launch yet.* instead of volume bars. |

![Empty lookup](../../../assets/screens/lookup-empty.png)

![Loading lookup](../../../assets/screens/lookup-loading.png)

### Reports

| State | Trigger |
|---|---|
| *No reports yet.* | No launch week collected yet |
| *In progress* tag | The current week |
| Locked mortality card | No confirmed deaths among the week's tokens |
| *Nothing to compare yet* | The first week, or the previous week lacks data |

### Embeds

Embeds show the same locked states as the Dashboard, so a published embed fills in by itself. See [Embedding charts](/guide/embeds/).

### Methodology

| Section | State |
|---|---|
| Sensitivity table | **-** cells until deaths exist |
| Log-rank | *Not yet available: {reason}* |
| Cox model | *Not fitted yet* with the deaths needed and the list of covariates |

## The timeline

For a cohort that started on 30 Nov 2026:

| Date | What unlocks |
|---|---|
| 30 Nov | Collection starts. Launch census fills within the hour. |
| 4 Dec | First confirmed deaths: survival curves, hazard, mortality tiles, the launchpad fallback in lookups. |
| A few days later | Enough deaths for log-rank tests (10) and the personalised lookup model (50). |
| 7 Dec onwards | A second launch week: cohort comparison and week-on-week report changes. |
| About 1, 2 and 4 weeks in | The day 7, 14 and 30 horizons become observable, as the oldest tokens reach that age. |
