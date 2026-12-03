"""Coingecko Pro API client: token-bucket rate limit, retry with backoff, SQLite cache, call counter.

Endpoint shapes verified against docs.coingecko.com (Dec 2026):
  GET /onchain/pools/megafilter                         (Analyst+) 20 pools/page
  GET /onchain/networks/{network}/new_pools             last 48h, 20 pools/page
  GET /onchain/networks/{network}/pools/{addr}/ohlcv/{timeframe}   limit<=1000, newest first
  GET /onchain/networks/{network}/tokens/{addr}/info
  GET /onchain/networks/{network}/tokens/{addr}/pools
"""
from __future__ import annotations

import hashlib
import json
import logging
import random
import sqlite3
import threading
import time
from collections import Counter
from pathlib import Path
from typing import Any

import httpx

from . import config

log = logging.getLogger("halflife.cg")

RETRY_STATUS = {408, 429, 500, 502, 503, 504}


class CoinGeckoError(RuntimeError):
    def __init__(self, status: int, path: str, body: str):
        super().__init__(f"HTTP {status} on {path}: {body[:300]}")
        self.status = status
        self.path = path
        self.body = body


class TokenBucket:
    """Thread-safe token bucket. `rate_per_min` tokens refill continuously; burst = capacity."""

    def __init__(self, rate_per_min: float, capacity: float | None = None, clock=time.monotonic, sleep=time.sleep):
        self.rate = rate_per_min / 60.0
        self.capacity = capacity if capacity is not None else max(1.0, rate_per_min / 60.0 * 5)  # ~5s burst
        self.tokens = self.capacity
        self.clock, self.sleep = clock, sleep
        self.last = clock()
        self.lock = threading.Lock()

    def acquire(self) -> None:
        while True:
            with self.lock:
                now = self.clock()
                self.tokens = min(self.capacity, self.tokens + (now - self.last) * self.rate)
                self.last = now
                if self.tokens >= 1:
                    self.tokens -= 1
                    return
                wait = (1 - self.tokens) / self.rate
            self.sleep(wait)


class ResponseCache:
    """On-disk cache keyed by path + sorted params. ttl=None means cache forever."""

    def __init__(self, path: Path):
        path.parent.mkdir(parents=True, exist_ok=True)
        self.db = sqlite3.connect(path, check_same_thread=False)
        self.lock = threading.Lock()
        self.db.execute(
            "CREATE TABLE IF NOT EXISTS http_cache ("
            " key TEXT PRIMARY KEY, path TEXT, params TEXT, body TEXT, fetched_at REAL)"
        )
        self.db.execute(
            "CREATE TABLE IF NOT EXISTS run_log ("
            " started_at REAL, finished_at REAL, label TEXT, network_calls INTEGER,"
            " cache_hits INTEGER, by_endpoint TEXT)"
        )
        self.db.commit()

    @staticmethod
    def key(path: str, params: dict) -> str:
        blob = path + "?" + json.dumps(params, sort_keys=True, default=str)
        return hashlib.sha256(blob.encode()).hexdigest()

    def get(self, key: str, ttl: float | None) -> Any | None:
        with self.lock:
            row = self.db.execute("SELECT body, fetched_at FROM http_cache WHERE key=?", (key,)).fetchone()
        if not row:
            return None
        if ttl is not None and time.time() - row[1] > ttl:
            return None
        return json.loads(row[0])

    def put(self, key: str, path: str, params: dict, body: Any) -> None:
        with self.lock:
            self.db.execute(
                "INSERT OR REPLACE INTO http_cache VALUES (?,?,?,?,?)",
                (key, path, json.dumps(params, sort_keys=True), json.dumps(body), time.time()),
            )
            self.db.commit()

    def log_run(self, started: float, label: str, calls: int, hits: int, by_endpoint: dict) -> None:
        with self.lock:
            self.db.execute(
                "INSERT INTO run_log VALUES (?,?,?,?,?,?)",
                (started, time.time(), label, calls, hits, json.dumps(by_endpoint)),
            )
            self.db.commit()


def _endpoint_name(path: str) -> str:
    """Collapse addresses so the counter groups by endpoint, e.g. /onchain/networks/solana/pools/*/ohlcv/day."""
    parts = path.strip("/").split("/")
    out = []
    for i, p in enumerate(parts):
        prev = parts[i - 1] if i else ""
        out.append("*" if prev in {"pools", "tokens"} and p not in {"megafilter"} else p)
    return "/" + "/".join(out)


class CoinGeckoClient:
    def __init__(
        self,
        api_key: str | None = None,
        *,
        base_url: str = config.BASE_URL,
        max_rpm: int = config.MAX_RPM,
        cache_path: Path | None = config.CACHE_PATH,
        max_retries: int = 6,
        transport: httpx.BaseTransport | None = None,
        sleep=time.sleep,
        label: str = "run",
    ):
        self._key = api_key or config.api_key()
        self.http = httpx.Client(
            base_url=base_url,
            headers={"x-cg-pro-api-key": self._key, "accept": "application/json"},
            timeout=30.0,
            transport=transport,
        )
        self.bucket = TokenBucket(max_rpm, sleep=sleep)
        self.cache = ResponseCache(cache_path) if cache_path else None
        self.max_retries = max_retries
        self.sleep = sleep
        self.label = label
        self.started = time.time()
        self.network_calls = 0
        self.cache_hits = 0
        self.by_endpoint: Counter[str] = Counter()
        self._count_lock = threading.Lock()

    # ---- core -------------------------------------------------------------
    def get(self, path: str, params: dict | None = None, *, ttl: float | None = None, use_cache: bool = True) -> Any:
        params = {k: v for k, v in (params or {}).items() if v is not None}
        key = ResponseCache.key(path, params)
        if use_cache and self.cache:
            hit = self.cache.get(key, ttl)
            if hit is not None:
                with self._count_lock:
                    self.cache_hits += 1
                return hit

        attempt = 0
        while True:
            self.bucket.acquire()
            with self._count_lock:
                self.network_calls += 1
                self.by_endpoint[_endpoint_name(path)] += 1
            try:
                resp = self.http.get(path, params=params)
            except (httpx.TransportError, httpx.TimeoutException) as e:
                status, retry_after, body = None, None, str(e)
            else:
                status, body = resp.status_code, resp.text
                retry_after = resp.headers.get("retry-after")
                if status == 200:
                    data = resp.json()
                    if self.cache and use_cache:
                        self.cache.put(key, path, params, data)
                    return data
                if status not in RETRY_STATUS:
                    raise CoinGeckoError(status, path, body)

            attempt += 1
            if attempt > self.max_retries:
                raise CoinGeckoError(status or -1, path, body)
            delay = min(60.0, 2 ** attempt) + random.uniform(0, 1)
            if retry_after:
                try:
                    delay = max(delay, float(retry_after))
                except ValueError:
                    pass
            log.warning("retry %d/%d on %s (status=%s) in %.1fs", attempt, self.max_retries, path, status, delay)
            self.sleep(delay)

    def summary(self) -> dict:
        return {
            "label": self.label,
            "network_calls": self.network_calls,
            "cache_hits": self.cache_hits,
            "by_endpoint": dict(self.by_endpoint),
            "seconds": round(time.time() - self.started, 1),
        }

    def close(self) -> None:
        s = self.summary()
        log.info("CG calls this run: %s network, %s cached, %s", s["network_calls"], s["cache_hits"], s["by_endpoint"])
        if self.cache:
            self.cache.log_run(self.started, self.label, self.network_calls, self.cache_hits, dict(self.by_endpoint))
        self.http.close()

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        self.close()

    # ---- endpoints ----------------------------------------------------------
    def megafilter(self, page: int = 1, *, ttl: float | None = 3600, use_cache: bool = True, **filters) -> dict:
        params = {"networks": config.NETWORK, "sort": "pool_created_at_desc", "page": page,
                  "include": "base_token,quote_token,dex", **filters}
        return self.get("/onchain/pools/megafilter", params, ttl=ttl, use_cache=use_cache)

    def new_pools(self, page: int = 1, *, ttl: float | None = 300) -> dict:
        return self.get(f"/onchain/networks/{config.NETWORK}/new_pools",
                        {"page": page, "include": "base_token,quote_token,dex"}, ttl=ttl)

    def pool_ohlcv(self, pool: str, timeframe: str = "day", *, aggregate: int = 1, limit: int = 1000,
                   before_timestamp: int | None = None, token: str = "base",
                   ttl: float | None = None) -> dict:
        return self.get(
            f"/onchain/networks/{config.NETWORK}/pools/{pool}/ohlcv/{timeframe}",
            {"aggregate": aggregate, "limit": limit, "currency": "usd", "token": token,
             "include_empty_intervals": "true", "before_timestamp": before_timestamp},
            ttl=ttl,
        )

    def token_info(self, token: str, *, ttl: float | None = None) -> dict:
        return self.get(f"/onchain/networks/{config.NETWORK}/tokens/{token}/info", ttl=ttl)

    def token_pools(self, token: str, page: int = 1, *, ttl: float | None = 86400) -> dict:
        return self.get(f"/onchain/networks/{config.NETWORK}/tokens/{token}/pools",
                        {"page": page, "include": "base_token,quote_token,dex"}, ttl=ttl)
