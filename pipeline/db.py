"""SQLite storage for the pipeline (data/halflife.db, gitignored)."""
from __future__ import annotations

import sqlite3
from pathlib import Path

from . import config

SCHEMA = """
CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT);

-- Every Solana pool seen by discovery. *_at_discovery fields are snapshots at discovery
-- time (see age_at_discovery_s); they are NOT launch values unless the age is small.
CREATE TABLE IF NOT EXISTS pools (
  address TEXT PRIMARY KEY,
  token_address TEXT,              -- the non-quote-asset side of the pool
  other_token_address TEXT,
  dex_id TEXT,
  name TEXT,
  pool_created_at TEXT,
  created_ts INTEGER,
  discovered_at INTEGER,
  source TEXT,                     -- megafilter | token_pools
  reserve_usd_at_discovery REAL,
  fdv_usd_at_discovery REAL,
  vol_h1_at_discovery REAL,
  tx_h1_at_discovery INTEGER
);
CREATE INDEX IF NOT EXISTS pools_token ON pools(token_address);
CREATE INDEX IF NOT EXISTS pools_created ON pools(created_ts);

CREATE TABLE IF NOT EXISTS tokens (
  address TEXT PRIMARY KEY,
  symbol TEXT,
  name TEXT,
  first_pool TEXT,
  first_dex_id TEXT,
  birth_ts INTEGER,                -- created_ts of earliest known pool
  first_seen_at INTEGER,
  sample_u REAL,                   -- deterministic hash of address in [0,1)
  sample_rate REAL,                -- inclusion probability used (weight = 1/rate)
  sampled INTEGER,
  cohort_status TEXT,              -- cohort | pre_cohort | unverified
  info_fetched_at INTEGER,
  info_error TEXT,
  mint_authority TEXT,
  freeze_authority TEXT,
  is_honeypot TEXT,
  gt_score REAL,
  launchpad_completed INTEGER,
  info_json TEXT
);
CREATE INDEX IF NOT EXISTS tokens_sampled ON tokens(sampled, info_fetched_at);

CREATE TABLE IF NOT EXISTS collector_runs (
  started INTEGER, finished INTEGER, mode TEXT, pages INTEGER, pools_seen INTEGER,
  pools_new INTEGER, late_arrivals INTEGER, tokens_new INTEGER, info_fetched INTEGER,
  network_calls INTEGER, note TEXT
);
"""


def connect(path: Path = config.DB_PATH) -> sqlite3.Connection:
    path.parent.mkdir(parents=True, exist_ok=True)
    # Collector, ingest and export share this file: wait for locks instead of failing.
    conn = sqlite3.connect(path, timeout=300)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA busy_timeout=300000")
    conn.executescript(SCHEMA)
    return conn


def get_meta(conn: sqlite3.Connection, key: str, default: str | None = None) -> str | None:
    row = conn.execute("SELECT value FROM meta WHERE key=?", (key,)).fetchone()
    return row[0] if row else default


def set_meta(conn: sqlite3.Connection, key: str, value) -> None:
    conn.execute("INSERT OR REPLACE INTO meta VALUES (?,?)", (key, str(value)))
