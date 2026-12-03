"""Central configuration. Every model-relevant definition lives here so it can be overridden."""
from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path

from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parent.parent
load_dotenv(ROOT / ".env")

DATA_DIR = ROOT / "data"
DB_PATH = DATA_DIR / "halflife.db"
CACHE_PATH = DATA_DIR / "cache.db"
# Exported JSON lives inside the web app so pages and the lookup API can bundle it.
PUBLIC_DIR = ROOT / "web" / "data"
FIXTURES_DIR = ROOT / "pipeline" / "fixtures"
CONFIG_DIR = ROOT / "config"

BASE_URL = "https://pro-api.coingecko.com/api/v3"
NETWORK = "solana"


def api_key() -> str:
    key = os.environ.get("COINGECKO_API_KEY", "").strip()
    if not key or key == "your_key_here":
        raise RuntimeError("COINGECKO_API_KEY is not set. Copy .env.example to .env and add your key.")
    return key


def _f(name: str, default: float) -> float:
    return float(os.environ.get(name, default))


@dataclass(frozen=True)
class LifecycleConfig:
    """Definitions of birth/death. See the Methodology page."""

    death_volume_usd: float = field(default_factory=lambda: _f("DEATH_VOLUME_USD", 1000))
    death_days: int = field(default_factory=lambda: int(_f("DEATH_DAYS", 3)))
    # The UTC birth day is partial (a token born at 23:50 has ~10 min of volume),
    # so it is never allowed to start a death run.
    skip_birth_day: bool = True


MAX_RPM = int(_f("CG_MAX_RPM", 400))
SENSITIVITY_THRESHOLDS_USD = (500, 1000, 5000)

# ---- Collection -----------------------------------------------------------------
# Quote assets: in a pool against one of these, the *other* side is the token we track.
QUOTE_MINTS = {
    "So11111111111111111111111111111111111111112",   # wrapped SOL
    "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",  # USDC
    "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB",  # USDT
}

# Follow-up sampling: inclusion probability by the dex id of the token's first pool.
# Discovery records every pool; only sampled tokens get token-info / OHLCV follow-up.
# Estimates are weighted by 1/rate, so per-dex rates can differ without bias.
SAMPLE_RATES = {"pump-fun": float(os.environ.get("SAMPLE_RATE_PUMPFUN", 0.02))}
SAMPLE_RATE_DEFAULT = float(os.environ.get("SAMPLE_RATE_DEFAULT", 0.10))

# Incremental discovery re-reads this many seconds below the newest pool already seen,
# to catch pools that appear in the index late.
DISCOVERY_OVERLAP_S = 600
# Megafilter's index is complete for roughly the first 72h (measured 3 Dec 2026).
MAX_BACKFILL_HOURS = 66
