---
title: Report files
description: Downloading weekly reports and reading their data files.
---

## Markdown download

Each report page's **Markdown** button calls:

```http
GET /api/reports/{year}-W{week}
```

It returns `text/markdown` with the report's text, for example `/api/reports/2026-W49`. An unknown week returns `404 Not found`.

## Data files

The hourly run publishes all report data to the public GitHub repository, under [`web/data/reports/`](https://github.com/Divine572/halflife/tree/main/web/data/reports):

| File | Contents |
|---|---|
| `index.json` | One entry per week, newest first: `week`, `from`, `to`, `complete`, `tokens`, `followed`. |
| `{week}.json` | The full report: census, mortality, per-launchpad rows, `changes` and the rendered `markdown`. |
| `{week}.md` | The same Markdown the download returns. |

Raw URL pattern, handy for scripts:

```
https://raw.githubusercontent.com/Divine572/halflife/main/web/data/reports/index.json
```

### `{week}.json` fields

| Field | Meaning |
|---|---|
| `week`, `from`, `to` | ISO week and its Monday and Sunday dates. |
| `complete` | False while the week is still running. |
| `death_volume_usd` | Death threshold used ($1,000). |
| `census.tokens` | Launchpad tokens born in the observed part of the week. |
| `census.hours_covered` | Hours of the week actually observed. |
| `census.launchpads[]` | `launchpad`, `tokens`, `share`. |
| `census.peak_hour` | `t` (UTC hour) and `tokens`. |
| `mortality` | `n`, `events` (deaths), `insufficient`, `s_at` (survival by day), `median_days`, `max_followup_days`. |
| `by_launchpad[]` | The same per launchpad, without follow-up length. |
| `changes[]` | Week-on-week sentences, only when both weeks have enough data. |
| `markdown` | The rendered report. |

The parent folder, [`web/data/`](https://github.com/Divine572/halflife/tree/main/web/data), holds the Dashboard's data the same way: `survival_500.json`, `survival_1000.json` and `survival_5000.json` (curves, hazard, cohorts and log-rank per threshold), `census.json` (hourly launches), `meta.json` (definitions and collection stats) and `cox.json` (the lookup model).
