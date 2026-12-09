---
title: Dashboard
description: Every part of the halflife Dashboard, what it shows and what it looks like before data arrives.
---

The Dashboard (`/`) is the home page. From top to bottom it has a header, a strip of four headline tiles, the **Mortality** section and the **Launch census** section.

:::note[About the screenshots]
Screenshots marked **SAMPLE DATA · illustration only** were rendered with simulated lifecycles run through halflife's real models, to show what a populated screen looks like. Their numbers are not real results. Unmarked screenshots show real data.
:::

![The Dashboard with real data, before the first confirmed deaths](../../../assets/screens/real-dashboard.png)

## Header

The eyebrow reads **Solana | Token launch mortality**, followed by the title and a one-paragraph summary. The line underneath gives four facts about the data (see [Data freshness](/start/freshness/)):

| Label | Meaning |
|---|---|
| Cohort since | The date collection started. Only tokens born after this are followed. |
| Pools recorded | Solana pools seen by discovery, including non-launchpad pools. |
| Tokens followed | Sampled tokens with a computed lifecycle. |
| Data through | Last complete UTC day in the survival data. Shows *pending* before the first follow-up run. |

## Headline tiles

![Headline tiles with sample data](../../../assets/screens/sample-kpis.png)

| Tile | What it shows | Small print | When it's blank |
|---|---|---|---|
| **Median lifespan** | Days until half of all tokens are dead. *not reached* if fewer than half have died. | Sample size, and the threshold if it isn't $1,000. | Before the first confirmed death: **-** and *Unlocks {date}*. |
| **Dead within 7 days** | Share of tokens dead by day 7. | Share dead by day 1. | Before the first death, or while day 7 isn't observable yet. |
| **New launchpad tokens / day** | Average launches per day on launchpads, from the census. | The number of hours averaged. | Before the collector has produced a complete hour. |
| **Launched on pump.fun** | pump.fun's share of launchpad launches. | Total tokens counted. | Same as above. |

The two mortality tiles follow the **Death threshold** switch. The two census tiles don't depend on it.

![Headline tiles before the first deaths](../../../assets/screens/real-kpis.png)

## Mortality

### Death threshold switch

The **$500 / $1,000 / $5,000** control at the top right of the section changes the daily volume under which a token counts as dying. Everything in this section and both mortality tiles redraw. A higher threshold calls more tokens dead, and sooner.

![The Mortality section at the $5,000 threshold, with sample data](../../../assets/screens/sample-threshold-5000.png)

### Survival curve

The main chart. The horizontal axis is **days since launch**, the vertical axis the **share still alive**.

- The **white line** is all tokens (weighted for sampling). Each **coloured line** is a launchpad, ending in that launchpad's logo.
- Lines are **step-shaped** because deaths are counted per day.
- **Hover** anywhere to see each line's survival on that day.
- The **chips** below the chart list each launchpad with its logo and sample size. Click one to hide its line, and again to show it. Colours stay the same when you hide lines, so pump.fun is always blue. A greyed-out chip reading *too few yet* means fewer than 30 of that launchpad's tokens are old enough to measure, so it has no line yet.
- Each line ends at the last day with at least 30 tokens still at risk. While follow-up is only a few days long, every day's value is marked with a dot.
- The bold sentence above the chart is the **takeaway**, written from the data (for example *"92% of new Solana tokens are dead within a week of launch."*). If day 7 isn't observable yet it uses day 1.
- The footer gives the sample size and number of deaths.

![Survival curves with the hover tooltip, with sample data](../../../assets/screens/sample-survival-tooltip.png)

![The same chart with pump.fun hidden, with sample data](../../../assets/screens/sample-survival-toggled.png)

Only launchpads with at least **30 followed tokens** get a line.

### Daily hazard

Bars show, for each day since launch, the share of tokens alive that morning that die that day. The takeaway names the peak day. Hover a bar for exact values and the number at risk. Days with fewer than 30 tokens at risk are cut off.

![Daily hazard with sample data](../../../assets/screens/sample-hazard.png)

### Launch-week cohorts

One survival curve per launch week (labelled by the Monday that starts it). If later weeks' curves sit higher, launches are getting healthier. It needs at least two weeks with 30+ followed tokens. Until then it reads **One cohort so far**.

![Launch-week cohorts with sample data](../../../assets/screens/sample-cohorts.png)

### Before the first deaths

Until a death can be confirmed, the whole section is replaced by a locked panel. It shows the unlock date and a progress bar for the first follow-up window, plus a list of what will appear.

![Locked Mortality section](../../../assets/screens/real-mortality-locked.png)

## Launch census

Counts **every** token born on a Solana launchpad (not just the sample), hour by hour, in UTC. Only complete hours are shown.

### New tokens per hour, by launchpad

Stacked bars, one colour per launchpad, with logos in the legend. Hover a bar for its breakdown. The takeaway gives the hourly average and the busiest single hour. *Other* covers launchpads outside the main list.

**Zooming.** Choose a window in three ways:

- The **24h / 3d / 7d / All** buttons above the chart.
- **Drag across the chart** to zoom into that stretch.
- **Drag the handles** of the overview strip under the chart to resize the window, or drag the shaded middle to slide it along.

**Reset zoom** returns to the whole period. The line under the chart says which window is shown. When the window is longer than two days, each bar is the average per hour over a block of 2, 3, 6, 12 or 24 hours, so bars stay wide enough to read. Zoom in to two days or less and each bar is a single hour.

Launchpad pages show the same chart for that launchpad alone.

![New tokens per hour with the hover tooltip](../../../assets/screens/real-births-tooltip.png)

### Launchpad share

A ranked table: tokens per day and share of launches for each launchpad, with a bar for scale. Click a name to open its [launchpad page](/guide/launchpads/). The takeaway compares the leader with the runner-up.

![Launchpad share](../../../assets/screens/real-share.png)

If the collector hasn't produced a complete hour yet, the section shows **No census data yet**.

## Embed buttons

Every chart card has an **Embed** button in its top-right corner. See [Embedding charts](/guide/embeds/).

## Full page with sample data

![The Dashboard with sample data](../../../assets/screens/sample-dashboard.png)
