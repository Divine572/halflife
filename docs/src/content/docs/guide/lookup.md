---
title: Token lookup
description: How to look up a Solana token, and how to read every part of the result.
---

The Lookup page (`/lookup`) analyses one token, live, from CoinGecko onchain data.

## Step by step

1. Open **Lookup** in the top bar.
2. Paste a Solana token (mint) address into the box. It's a 32 to 44 character string such as `GyPqGvsdY6LzfZW3MEeNJX3yMBsEPnWQdo5daT12pump`. A pool address or wallet address won't work.
3. Press **Analyse token** or hit Enter. The button reads **Analysing…** and placeholder blocks appear while halflife reads the token. This usually takes a few seconds.
4. Read the result (below). The address is added to the page URL (`/lookup?address=…`), so you can bookmark or share the link and it reruns the lookup when opened.

![The empty Lookup page](../../../assets/screens/lookup-empty.png)

![Lookup while loading](../../../assets/screens/lookup-loading.png)

## Reading the result

![A real lookup result](../../../assets/screens/real-lookup-result.png)

### Token header

- **Image, name and symbol** from CoinGecko. Tokens without an image show their first two letters.
- **Launchpad**: where the token's first pool was created, with its logo.
- **Born**: creation time of the first pool, in UTC.
- **Age**: hours or days since birth.
- **Pools**: how many Solana pools the token has (CoinGecko returns up to 20 top pools).
- **Short address ↗**: opens the token on Solscan.

### Status badge

On the right of the header:

- **✓ Not dead (yet)**: at least one of the last 3 complete days had volume at or above the death threshold, or the token isn't old enough for 3 complete days yet.
- **✕ Dead by halflife's definition** (red): volume was below the threshold on each of the last 3 complete UTC days.

Hover the badge to see the exact rule.

### Survival estimate

What happened to tokens with a similar launch. It comes in three forms, depending on how much data halflife has.

**1. Personalised estimate (Cox model).** Once the model is trained (50+ confirmed deaths with launch data):

- A headline: *"Tokens like this one had a 74% chance of being dead by day 14."* It uses day 14, or day 7 or day 1 if longer horizons aren't observable yet.
- Four tiles: **Dead by day 1, 7, 14, 30**, each with a red bar. **-** means that horizon isn't observable yet.
- **What drives this estimate**: the three launch factors that move this token's risk the most. A **red dot** means the factor *raises* death risk compared with a typical launch; a **teal dot** means it *lowers* it.
- Footer: the number of tokens the model was trained on and its **held-out C-index**, a measure of how well it ranks tokens by risk (0.5 is a coin flip, 1.0 is perfect).

![Personalised estimate, with sample data](../../../assets/screens/sample-lookup-cox.png)

**2. Launchpad curve.** Before the model is trained but once survival curves exist, the panel shows the observed survival of the token's launchpad (or of all tokens, if the launchpad has too few followed tokens). The footer says which group and sample size it used. There are no drivers in this form.

![Launchpad fallback estimate, with sample data](../../../assets/screens/sample-lookup-km.png)

**3. No estimate yet.** Before any deaths are confirmed, the panel explains that the model only learns from observed deaths. The launch profile and status beside it are still live.

:::caution[An estimate is not a forecast for this token]
The estimate describes what happened to past tokens that launched like this one. It ignores everything after launch day: news, listings, a team that keeps building. Use it as a base rate, not as financial advice.
:::

### Launch profile

| Row | Meaning |
|---|---|
| **First-hour volume** | USD traded across the token's pools in its first 60 minutes. |
| **Rest of launch day** | USD traded from the end of the first hour to midnight UTC on the launch day. $0 is normal for tokens born late in the day. |
| **Launch-day drawdown** | The deepest fall from the running peak price during the launch day (15-minute candles). *no trades* if there were none. |
| **Launched at** | Exact launch time in UTC, and how much of the UTC day was left. |
| **Mint authority** | *revoked* (no one can mint more supply), *still live* (the deployer can mint more) or *unknown at launch*. |
| **Freeze authority** | *revoked*, *still live* (the deployer can freeze holders' tokens) or *unknown at launch*. |

Authority status can only be read as it is *now*. halflife treats it as the launch value only while the launch day is still in progress. After that it shows *unknown at launch*, so the model never sees information from after launch. While the launch day is still running, the section title adds **· launch day in progress**, and the estimate notes that it will change.

### Recent daily volume

Bars for up to the last 7 complete UTC days since the launch day. **Blue** bars are at or above the death threshold; **grey** bars are below it. The dashed red line marks the threshold. Hover a bar for the exact amount. A token born today shows *No complete days since launch yet.*

## When something goes wrong

Errors appear as a red banner under the search box. The full list, with causes and fixes, is in [Error messages](/halflife/reference/errors/).

![Invalid address error](../../../assets/screens/lookup-error-invalid.png)

## Tips

- Lookups work for **any** Solana token, not just ones in halflife's sample. Very old or very large tokens (such as wrapped SOL) work too, but the launch-based estimate is meant for new launches.
- Results are cached for up to 5 minutes, so rerunning immediately returns the same answer.
