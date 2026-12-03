import pytest

from pipeline import collect, db


class FakeCG:
    """Megafilter stub: records requested age windows; returns empty pages."""
    network_calls = 0

    def __init__(self, fail_after=None):
        self.windows, self.fail_after = [], fail_after

    def megafilter(self, page=1, pool_created_hour_min=None, pool_created_hour_max=None, **kw):
        if self.fail_after is not None and len(self.windows) >= self.fail_after:
            raise RuntimeError("simulated crash")
        self.windows.append((pool_created_hour_min, pool_created_hour_max))
        return {"data": []}


@pytest.fixture
def conn(tmp_path):
    return db.connect(tmp_path / "t.db")


def test_backfill_sets_cohort_start_only_on_completion_and_resumes(conn, monkeypatch):
    clock = {"t": 1_800_000_000.0}
    monkeypatch.setattr(collect.time, "time", lambda: clock["t"])

    c = collect.Collector(FakeCG(fail_after=3), conn)
    with pytest.raises(RuntimeError):
        c.backfill(10)
    assert db.get_meta(conn, "cohort_start_ts") is None  # not complete: no cohort start
    anchor = int(db.get_meta(conn, "backfill_anchor_ts"))
    assert anchor == 1_800_000_000

    clock["t"] += 600  # restart 10 minutes later
    cg = FakeCG()
    collect.Collector(cg, conn).backfill(10)
    assert cg.windows[0][0] > 2.5  # resumed near hour 3, not from 0
    assert int(db.get_meta(conn, "cohort_start_ts")) == anchor - 10 * 3600
    assert db.get_meta(conn, "backfill_complete_ts") is not None


def test_catch_up_never_moves_cohort_start(conn, monkeypatch):
    monkeypatch.setattr(collect.time, "time", lambda: 1_800_000_000.0)
    db.set_meta(conn, "cohort_start_ts", 123)
    collect.Collector(FakeCG(), conn).backfill(2, set_cohort=False)
    assert db.get_meta(conn, "cohort_start_ts") == "123"


def test_parse_pool_tracks_the_non_quote_side():
    sol = "So11111111111111111111111111111111111111112"
    p = {
        "attributes": {"address": "P", "pool_created_at": "2026-12-01T00:00:00Z", "name": "x"},
        "relationships": {"base_token": {"data": {"id": f"solana_{sol}"}}, "quote_token": {"data": {"id": "solana_TOK"}},
                          "dex": {"data": {"id": "raydium"}}},
    }
    assert collect.parse_pool(p, {})["token_address"] == "TOK"
    p["relationships"]["quote_token"]["data"]["id"] = "solana_EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v"
    assert collect.parse_pool(p, {}) is None  # SOL/USDC is not a token launch


def test_sampling_is_deterministic():
    assert collect.sample_u("abc") == collect.sample_u("abc")
    assert 0 <= collect.sample_u("abc") < 1
