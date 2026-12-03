---
title: Quick tour
description: A five-minute walk through halflife's pages.
---

halflife has five pages, all reachable from the top bar.

![The halflife navigation bar](../../../assets/screens/nav.png)

| Link | What it's for |
|---|---|
| **Dashboard** | The big picture: how long new tokens live, and how many launch every hour. |
| **Launchpads** | The same numbers for each launchpad, side by side, with a page per launchpad. |
| **Lookup** | One token: paste an address and see its launch profile, its status and its survival odds. |
| **Reports** | A short note per launch week. |
| **Methodology** | Exactly how every number is defined and estimated. |

On the right of the bar, **Updated … UTC** is when the data behind the pages was last rebuilt (see [Data freshness](/halflife/start/freshness/)). The Solana mark is a reminder that halflife covers Solana only.

## 1. Read the headline

Open the **Dashboard**. The four tiles at the top answer the main questions: the median lifespan, the share dead within seven days, how many tokens launch per day, and pump.fun's share of them.

![Dashboard headline tiles, with sample data](../../../assets/screens/sample-kpis.png)

A tile shows **-** and a note such as *Unlocks 4 Dec* when that number can't be measured yet. That's expected early on; see [Empty, locked and loading states](/halflife/reference/states/).

## 2. Compare launchpads

Under **Mortality**, each coloured line is a launchpad and the white line is all tokens. A line that drops faster means tokens from that launchpad die sooner. Click a launchpad chip under the chart to hide or show its line. Switch the **Death threshold** to see whether the picture changes under a stricter or looser definition of "dead".

![Survival curves by launchpad, with sample data](../../../assets/screens/sample-survival-tooltip.png)

## 3. Check a token

Go to **Lookup**, paste a Solana token address and press **Analyse token**. You'll see when and where the token launched, how its first day went, whether it already meets the definition of dead, and how likely tokens like it were to die.

![A lookup result](../../../assets/screens/real-lookup-result.png)

## 4. Share a chart

Every chart has an **Embed** button. Copy the snippet into any web page and the chart stays live. See [Embedding charts](/halflife/guide/embeds/).

## 5. Learn the vocabulary

Before reading too much into a number, skim [Key concepts](/halflife/start/concepts/). It explains birth, death, censoring, survival and hazard in plain language.
