---
title: Weekly reports
description: The data-only weekly note for each launch week.
---

halflife writes one report per **ISO week** (Monday to Sunday, UTC) of launches. Every sentence is generated from the data. A statement is left out when the data can't support it, rather than being padded with commentary.

## The reports list

`/reports` lists every week, newest first: the week number, its dates, an **In progress** tag for the current week, the number of launchpad launches and the number of followed tokens.

![Reports list with real data](../../../assets/screens/real-reports.png)

## A report

`/reports/{year}-W{week}`, for example `/reports/2026-W49`.

![A weekly report with sample data](../../../assets/screens/sample-report.png)

| Part | What it shows |
|---|---|
| **Title and dates** | The week, its Monday-to-Sunday dates and, for the current week, *In progress: numbers will change*. |
| **Markdown** button | Downloads the same report as a Markdown file, ready for a newsletter or forum post. |
| **Tiles** | Launchpad tokens born that week (and how many hours were observed), launches per day, dead by day 1 and median lifespan for that week's tokens. |
| **The cohort** | Which launchpad led, the busiest hour, and a bar per launchpad with its count and share. |
| **What changed** | Week-on-week changes in day-1 mortality, launch rate and the launchpad with the biggest move. Only stated when **both** weeks have enough data. |
| **Mortality** | Followed tokens, confirmed deaths and follow-up length, then a table per launchpad: followed, dead by day 1, dead by day 7, median. |

### States

- **The current week** is always *in progress*: its tokens keep being followed, so its mortality numbers move every hour.
- **Before any confirmed deaths**, the mortality card is locked and says how many of the week's tokens are being followed. The tiles show **-** and *Not observable yet*.
- **The first week** has nothing to compare against, so *What changed* says so.
- **A week with fewer hours observed** (such as the week collection started) reports its hours, and its launches per day are averaged over those hours only.

![A weekly report with real data, before the first confirmed deaths](../../../assets/screens/real-report.png)

Reports update every hour along with the rest of the data. A finished week keeps changing slightly as its tokens' follow-up gets longer, because longer follow-up reveals more deaths.

For the files behind reports, see [Report files](/halflife/reference/report-files/).
