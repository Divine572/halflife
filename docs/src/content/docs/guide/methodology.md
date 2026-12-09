---
title: Methodology page
description: What's on the in-app Methodology page and how to read its tables.
---

The Methodology page (`/methodology`) is the in-app technical reference. It's written to be checkable: every definition, choice and diagnostic behind the numbers is listed there. This guide summarises each section. For the ideas themselves, start with [Key concepts](/start/concepts/).

![Methodology page with sample data](../../../assets/screens/sample-methodology.png)

## Sections

### Definitions
Birth, death, censoring and launchpad, with the current threshold and number of days filled in.

### Data collection
Why halflife records pools at birth instead of backfilling history, how the cohort is defined and how the sample works, with the live sampling rates.

### Estimation
Kaplan-Meier with 95% bands, weighted for sampling. How daily hazard is computed. The rule that survival is never extended past the longest follow-up. The minimum group size.

### Sensitivity to the death threshold
A table with one row per threshold ($500, $1,000, $5,000):

| Column | Meaning |
|---|---|
| Followed | Tokens in the survival sample. |
| Deaths | Confirmed deaths under that threshold. |
| Dead by day 1 / day 7 | Mortality at those horizons. |
| Median lifespan | Days until half are dead. |

If the conclusions look the same in all three rows, they don't hinge on where the line is drawn. Cells read **-** until there is data.

### Launchpad differences (log-rank test)
A test of whether launchpads' survival curves really differ, or only differ by chance:

- **Multivariate test**: all launchpads at once, with its χ² statistic, degrees of freedom and p-value.
- **Pairwise table**: each launchpad against the largest one. *Different (p < 0.05)* means the gap is unlikely to be chance. *No clear difference* means it could be.

Tests use real token counts, not sampling weights: each launchpad is sampled at one fixed rate, so its sample already represents it, and counting a sampled token as 10 or 50 tokens would overstate the evidence. Tests need at least 10 confirmed deaths. Before that, the section says *Not yet available* with the reason.

### Token lookup: Cox proportional hazards model
How the personalised lookup estimate is built. Once the model is trained:

- **Tiles**: tokens and deaths used; **C-index (training)** and **C-index (hold-out)**, measured on the newest 20% of launches, which the model never saw (0.5 = random, 1.0 = perfect ranking); and whether the baseline is shared or split by launchpad.
- **Covariate table**: each launch factor with its **hazard ratio** (above 1 raises daily death risk, below 1 lowers it), 95% confidence interval and p-value. Factors with p < 0.05 are shown brighter.
- **PH test p**: a check that a factor's effect is steady over time. Values under 0.01 are flagged in red. If the launchpad terms fail it, the model gives each launchpad its own baseline instead.

Deaths are counted per day, and most tokens die on the same day. The model's starting curve (its *baseline*) therefore uses a method built for daily data (the Kalbfleisch-Prentice estimator). The common alternative assumes deaths are spread over continuous time, and with this data it would put day-1 survival near 37% instead of about 1%. As with the survival curves, the lookup gives no estimate for a day with fewer than 30 tokens still at risk.

Before the model is trained, the section lists the covariates it will use and how many deaths it is waiting for.

![Methodology page with real data](../../../assets/screens/real-methodology.png)

### Limitations
Short follow-up in the first weeks, wash trading making dead tokens look alive, and pools missed during collector downtime.
