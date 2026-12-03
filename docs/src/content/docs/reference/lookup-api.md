---
title: Lookup API
description: The JSON endpoint behind the token lookup page.
---

The Lookup page is built on a public JSON endpoint you can call yourself.

```http
GET /api/lookup?address={solana_token_mint}
```

- Responses can be cached for up to **5 minutes** (`cache-control: public, s-maxage=300`).
- Errors return a non-200 status with `{ "error": "message" }`. The messages are listed in [Error messages](/halflife/reference/errors/).
- Please be gentle: each call makes several CoinGecko requests.

## Example

```bash
curl "https://<halflife-site>/api/lookup?address=GyPqGvsdY6LzfZW3MEeNJX3yMBsEPnWQdo5daT12pump"
```

```json
{
  "token": {
    "address": "GyPqGvsdY6LzfZW3MEeNJX3yMBsEPnWQdo5daT12pump",
    "name": "WarrenBuffett", "symbol": "BUFFET",
    "image": "https://assets.geckoterminal.com/…",
    "launchpad": "pump.fun", "launchpad_kind": "launchpad", "dex_id": "pump-fun",
    "birth": "2026-12-01T23:42:46.000Z", "age_days": 1.09, "pools": 1, "graduated": false
  },
  "launch": {
    "first_hour_volume": 99.36, "birthday_volume": 0, "birthday_drawdown": 0.0013,
    "birthday_hours": 0.29, "launch_hour_utc": 23, "weekend": 0,
    "mint_live": null, "freeze_live": null, "launch_day_open": false
  },
  "status": {
    "recent": [{ "day": "2026-12-02", "volume_usd": 0 }],
    "meets_death_definition": false, "threshold_usd": 1000, "death_days": 3
  },
  "estimate": { "kind": "none", "survival": {}, "drivers": [], "note": "needs at least 50 observed deaths with launch covariates" }
}
```

## Fields

### `token`

| Field | Type | Meaning |
|---|---|---|
| `address` | string | The token mint you asked for. |
| `name`, `symbol` | string | From CoinGecko. |
| `image` | string or null | Token image URL, or null if there's none. |
| `launchpad` | string | Display name of the first pool's platform (see [Launchpads covered](/halflife/reference/launchpads/)), or `Other`. |
| `launchpad_kind` | string | `launchpad`, `amm` or `unknown`. |
| `dex_id` | string | CoinGecko DEX id of the first pool. |
| `birth` | ISO time | Creation time of the earliest known pool. |
| `age_days` | number | Days since birth. |
| `pools` | number | Number of pools returned (up to 20). |
| `graduated` | boolean or null | Whether the launchpad curve completed, if CoinGecko knows. |

### `launch`

| Field | Type | Meaning |
|---|---|---|
| `first_hour_volume` | USD | Volume in the first 60 minutes, across launch-day pools. |
| `birthday_volume` | USD | Volume from the end of the first hour to the end of the launch UTC day. |
| `birthday_drawdown` | 0 to 1, or null | Deepest fall from the running peak on the launch day (15-minute candles). Null if there were no trades. |
| `birthday_hours` | hours | Hours of the launch UTC day that remained after birth. |
| `launch_hour_utc` | 0 to 23 | Hour of birth. |
| `weekend` | 0 or 1 | Born on a Saturday or Sunday (UTC). |
| `mint_live`, `freeze_live` | 1, 0 or null | Authority still live (1), revoked (0) or unknown at launch (null). Only known while the launch day is open. |
| `launch_day_open` | boolean | True while the launch UTC day is still in progress. |

### `status`

| Field | Type | Meaning |
|---|---|---|
| `recent` | array | Up to 7 complete UTC days after the launch day: `{ day, volume_usd }`, summed over the token's most liquid pools (up to 5). |
| `meets_death_definition` | boolean | True if each of the last `death_days` complete days was below `threshold_usd`. |
| `threshold_usd`, `death_days` | number | The definition used (defaults $1,000 and 3). |

### `estimate`

`kind` decides the shape:

| `kind` | When | Extra fields |
|---|---|---|
| `cox` | The personalised model is trained | `survival`, `drivers` (top 3: `name`, `contribution`, `text`; positive contribution = higher risk), `c_index` (held-out), `n`, `note` |
| `launchpad_km` | The model isn't trained, but survival curves exist | `survival`, `group` (the curve used), `n`, `note` |
| `none` | No confirmed deaths yet | `note` explains why |

`survival` maps day (`"1"`, `"7"`, `"14"`, `"30"`) to the probability of still being alive, or `null` if that horizon isn't observable yet. Dead-by-day-N is `1 − survival[N]`.
