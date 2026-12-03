---
title: Embedding charts
description: Put live halflife charts on your own site, newsletter or blog.
---

Every chart on halflife can be embedded. An embedded chart is a chromeless version of the chart (no navigation bar) that updates whenever halflife's data updates.

## Get the code

1. Find the chart on the Dashboard.
2. Click **Embed** in the chart's top-right corner.
3. Click **Copy code** and paste the snippet into your page's HTML. **Preview ↗** opens the embed on its own.

![The Embed popover](../../../assets/screens/embed-popover.png)

The snippet looks like this:

```html
<iframe src="https://<halflife-site>/embed/survival" width="100%" height="460"
  style="border:0;border-radius:16px" loading="lazy" title="halflife chart"></iframe>
```

## Available charts

| Embed URL | Chart |
|---|---|
| `/embed/survival` | Survival curves by launchpad |
| `/embed/hazard` | Daily hazard for all tokens |
| `/embed/cohorts` | Launch-week cohorts |
| `/embed/births` | New tokens per hour, by launchpad |
| `/embed/share` | Launchpad share leaderboard |

## Choosing the death threshold

The three mortality charts accept `?threshold=` with one of `500`, `1000` or `5000`:

```
/embed/survival?threshold=5000
```

Any other value falls back to the default, $1,000. The census charts (`births`, `share`) don't depend on the threshold.

## What embeds look like

![Embedded survival chart, with sample data](../../../assets/screens/sample-embed-survival.png)

![Embedded launches-per-hour chart](../../../assets/screens/real-embed-births.png)

Each embed keeps its takeaway, its hover tooltips and the **Data from CoinGecko** attribution. Please don't hide the attribution.

### Before data exists

An embedded mortality chart shows the same locked panel as the Dashboard until the first deaths are confirmed, so a page you publish early fills in by itself.

![Embedded survival chart before the first deaths](../../../assets/screens/real-embed-survival.png)

An embedded census chart with no data yet shows **No census data yet**. An unknown chart name shows the not-found page.

## Sizing tips

- `height="460"` fits every chart. The cohort and hazard charts are shorter, so 380 works for them.
- Charts are responsive: `width="100%"` adapts to your column. Below about 360px wide, labels get crowded.
