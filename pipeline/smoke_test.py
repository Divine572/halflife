"""Milestone 1 smoke test: hit each endpoint once, save sample responses to pipeline/fixtures/,
and probe megafilter's historical depth and pagination.

    uv run python -m pipeline.smoke_test
"""
from __future__ import annotations

import json
import logging
from collections import Counter

from . import config
from .cg_client import CoinGeckoClient, CoinGeckoError

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")


def save(name: str, data) -> None:
    config.FIXTURES_DIR.mkdir(parents=True, exist_ok=True)
    (config.FIXTURES_DIR / f"{name}.json").write_text(json.dumps(data, indent=2))


def pools_summary(resp: dict) -> list[tuple]:
    return [
        (p["attributes"]["pool_created_at"], p["relationships"]["dex"]["data"]["id"], p["attributes"]["address"])
        for p in resp.get("data", [])
    ]


def main() -> None:
    dexes: Counter[str] = Counter()
    with CoinGeckoClient(label="smoke_test") as cg:
        mf = cg.megafilter(page=1)
        save("megafilter_page1", mf)
        rows = pools_summary(mf)
        print(f"megafilter p1: {len(rows)} pools; newest={rows[0][0] if rows else None} oldest={rows[-1][0] if rows else None}")
        dexes.update(r[1] for r in rows)

        npools = cg.new_pools(page=1)
        save("new_pools_page1", npools)
        dexes.update(r[1] for r in pools_summary(npools))
        print(f"new_pools p1: {len(npools.get('data', []))} pools")

        # Pick a pool that is a few days old so OHLCV has some history.
        aged = cg.megafilter(page=1, pool_created_hour_min=72, pool_created_hour_max=96)
        save("megafilter_aged_72_96h", aged)
        target = aged["data"][0] if aged.get("data") else mf["data"][0]
        pool_addr = target["attributes"]["address"]
        token_addr = target["relationships"]["base_token"]["data"]["id"].split("_", 1)[1]
        print(f"sample pool={pool_addr} token={token_addr} created={target['attributes']['pool_created_at']}")

        save("ohlcv_day", cg.pool_ohlcv(pool_addr, "day"))
        save("ohlcv_hour", cg.pool_ohlcv(pool_addr, "hour", limit=48))
        save("token_info", cg.token_info(token_addr))
        save("token_pools", cg.token_pools(token_addr))

        # --- historical depth: can megafilter reach pools 30/60/90/120 days old?
        print("\nDepth probe (pool_created_hour window of 1h):")
        for days in (7, 30, 60, 90, 120):
            h = days * 24
            try:
                r = cg.megafilter(page=1, pool_created_hour_min=h, pool_created_hour_max=h + 1)
                rows = pools_summary(r)
                print(f"  {days:>3}d: {len(rows)} pools on page 1; e.g. {rows[0][0] if rows else '-'}")
                if days == 90:
                    save("megafilter_depth_90d", r)
            except CoinGeckoError as e:
                print(f"  {days:>3}d: ERROR {e}")

        # --- pagination: how deep can we page one window?
        print("\nPagination probe (pools aged 24-48h):")
        for page in (1, 5, 10, 11, 25, 50, 100):
            try:
                r = cg.megafilter(page=page, pool_created_hour_min=24, pool_created_hour_max=48)
                rows = pools_summary(r)
                print(f"  page {page:>3}: {len(rows)} pools" + (f" ({rows[0][0]} .. {rows[-1][0]})" if rows else ""))
                dexes.update(x[1] for x in rows)
                if not rows:
                    break
            except CoinGeckoError as e:
                print(f"  page {page:>3}: ERROR {e}")
                break

        print("\nDex ids seen:", dict(dexes.most_common()))
        print("Call summary:", cg.summary())


if __name__ == "__main__":
    main()
