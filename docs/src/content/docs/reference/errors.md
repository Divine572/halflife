---
title: Error messages
description: Every error halflife can show, what causes it and what to do.
---

## Token lookup errors

Lookup errors appear as a red banner under the search box. The previous result, if any, is cleared.

![A lookup error banner](../../../assets/screens/lookup-error-notfound.png)

| Message | Cause | What to do |
|---|---|---|
| **That doesn't look like a Solana token address.** | The text isn't 32 to 44 base58 characters (Solana addresses never contain `0`, `O`, `I` or `l`). Usually a partial paste, an Ethereum `0x…` address or extra characters. | Copy the full mint address from Solscan, a DEX or the launchpad page. |
| **Token not found on Solana.** | The address is valid but CoinGecko has no Solana token with it. Often a wallet or pool address instead of a token mint, or a token from another chain. | Check that it's the **token mint**, not a pool or wallet. |
| **No Solana pools found for this token.** | The token exists but has no trading pool on a DEX CoinGecko indexes yet. Very new tokens can take a few minutes to be indexed. | Try again in a few minutes. Without a pool there's no launch to analyse. |
| **CoinGecko is busy. Try again in a moment.** | CoinGecko rate-limited halflife or had a server error, three times in a row. | Wait 30 seconds and retry. |
| **CoinGecko returned {code}.** | Any other unexpected reply from CoinGecko. | Retry later. If it persists, [open an issue](https://github.com/Divine572/halflife/issues). |
| **Something went wrong while looking up this token.** | An unexpected error inside halflife, for example an unusual response shape. | Retry. If it happens for one token every time, open an issue with the address. |
| **Network error. Try again.** | Your browser couldn't reach halflife: offline, a VPN or an ad blocker interfering. | Check your connection and retry. |
| **Lookup failed.** | The server returned an error without a message. | Retry. |
| **Lookup is not configured (COINGECKO_API_KEY missing).** | Only on self-hosted copies: the server has no CoinGecko API key. | Operators: set `COINGECKO_API_KEY` in the web app's environment. |

![Invalid address](../../../assets/screens/lookup-error-invalid.png)

![CoinGecko busy](../../../assets/screens/lookup-error-busy.png)

![Network error](../../../assets/screens/lookup-error-network.png)

## Page not found

A mistyped URL, a launchpad halflife doesn't track (`/launchpads/…`) or a report week that doesn't exist (`/reports/…`) shows the not-found page, with links back to the main pages.

![Not-found page](../../../assets/screens/not-found.png)

An unknown embed (`/embed/…`) shows a compact message listing the available charts instead, so it fits inside an iframe.

## Not errors

These are expected states, not failures. See [Empty, locked and loading states](/halflife/reference/states/).

- **-** in a tile or table cell.
- *not reached* for a median lifespan.
- *Survival curves unlock {date}*.
- *No estimate yet.* in a lookup.
- *unknown at launch* for mint or freeze authority.
