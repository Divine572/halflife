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
PUBLIC_DIR = DATA_DIR / "public"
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
