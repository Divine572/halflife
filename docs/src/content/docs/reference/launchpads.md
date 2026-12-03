---
title: Launchpads covered
description: The launchpads and DEXes halflife recognises, and how tokens are grouped.
---

A token's **launchpad** is the platform of its *first* Solana pool, identified by CoinGecko's DEX id.

## Launchpads

These are bonding-curve launch venues. Tokens born here are counted in the launch census and get their own survival curves.

| | Launchpad | CoinGecko DEX id | Colour on charts |
|---|---|---|---|
| <img src="/halflife/logos/pump-fun.jpg" width="24" alt="" /> | **pump.fun** | `pump-fun` | Blue |
| <img src="/halflife/logos/meteora.jpg" width="24" alt="" /> | **Meteora DBC** (Dynamic Bonding Curve) | `meteora-dbc` | Teal |
| <img src="/halflife/logos/stonkfun.png" width="24" alt="" /> | **stonk.fun** | `stonkfun` | Orange |
| <img src="/halflife/logos/letsbonk.png" width="24" alt="" /> | **letsbonk.fun** | `letsbonk-fun` | Green |
| <img src="/halflife/logos/raydium.jpg" width="24" alt="" /> | **LaunchLab** (Raydium) | `raydium-launchlab` | Amber |
| <img src="/halflife/logos/bags.png" width="24" alt="" /> | **Bags** | `bags-fm` | Pink |

Colours are fixed per launchpad, so a launchpad keeps its colour on every chart and when other lines are hidden.

## AMMs and graduation venues

These are regular DEXes, where bonding-curve tokens usually move ("graduate") once they fill their curve. A token whose **first** pool is on one of these is often an existing token rather than a fresh launch, so these tokens are left out of the launch census.

| | Venue | CoinGecko DEX ids |
|---|---|---|
| <img src="/halflife/logos/pumpswap.jpg" width="24" alt="" /> | PumpSwap | `pumpswap` |
| <img src="/halflife/logos/raydium.jpg" width="24" alt="" /> | Raydium | `raydium`, `raydium-clmm` |
| <img src="/halflife/logos/meteora.jpg" width="24" alt="" /> | Meteora | `meteora`, `meteora-damm-v2` |
| <img src="/halflife/logos/orca.png" width="24" alt="" /> | Orca | `orca` |

## Other

Any DEX not listed above is grouped as **Other** (grey on charts), for example FluxBeam, Moonshot or Manifest.

## Graduation doesn't reset a token

When a pump.fun token graduates to PumpSwap, it gets a new pool, but its **birth** stays at the first pool, and its **volume** is summed across all its pools. A graduated token keeps its launchpad label and keeps being followed as one token.

## Logos

Logos come from the platforms' own listings (CoinGecko exchange and coin pages, and the launchpads' sites) and belong to their owners.
