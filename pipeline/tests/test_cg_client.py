import httpx
import pytest

from pipeline.cg_client import CoinGeckoClient, CoinGeckoError, TokenBucket, _endpoint_name


def make_client(tmp_path, handler, **kw):
    return CoinGeckoClient(api_key="test", cache_path=tmp_path / "c.db",
                           transport=httpx.MockTransport(handler), sleep=lambda s: None, **kw)


def test_retries_429_then_succeeds(tmp_path):
    calls = {"n": 0}

    def handler(req):
        calls["n"] += 1
        assert req.headers["x-cg-pro-api-key"] == "test"
        return httpx.Response(429) if calls["n"] < 3 else httpx.Response(200, json={"ok": 1})

    cg = make_client(tmp_path, handler)
    assert cg.get("/x") == {"ok": 1}
    assert cg.network_calls == 3


def test_4xx_raises_without_retry(tmp_path):
    cg = make_client(tmp_path, lambda r: httpx.Response(401, text="bad key"))
    with pytest.raises(CoinGeckoError):
        cg.get("/x")
    assert cg.network_calls == 1


def test_gives_up_after_max_retries(tmp_path):
    cg = make_client(tmp_path, lambda r: httpx.Response(503), max_retries=2)
    with pytest.raises(CoinGeckoError):
        cg.get("/x")
    assert cg.network_calls == 3


def test_cache_makes_reruns_free(tmp_path):
    cg = make_client(tmp_path, lambda r: httpx.Response(200, json={"v": 1}))
    cg.get("/x", {"b": 2, "a": 1})
    cg.get("/x", {"a": 1, "b": 2})  # same params, different order
    assert (cg.network_calls, cg.cache_hits) == (1, 1)
    cg.close()
    cg2 = make_client(tmp_path, lambda r: pytest.fail("should hit disk cache"))
    assert cg2.get("/x", {"a": 1, "b": 2}) == {"v": 1}


def test_cache_ttl_expiry(tmp_path):
    cg = make_client(tmp_path, lambda r: httpx.Response(200, json={}))
    cg.get("/x", ttl=0)
    cg.get("/x", ttl=-1)  # already expired
    assert cg.network_calls == 2


def test_token_bucket_throttles():
    t = {"now": 0.0}
    slept = []

    def sleep(s):
        slept.append(s)
        t["now"] += s

    b = TokenBucket(60, capacity=1, clock=lambda: t["now"], sleep=sleep)
    for _ in range(3):
        b.acquire()
    assert sum(slept) == pytest.approx(2.0)  # 1 token/sec after the burst


def test_endpoint_name_collapses_addresses():
    assert _endpoint_name("/onchain/networks/solana/pools/ABC/ohlcv/day") == "/onchain/networks/solana/pools/*/ohlcv/day"
    assert _endpoint_name("/onchain/pools/megafilter") == "/onchain/pools/megafilter"
