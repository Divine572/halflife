#!/usr/bin/env bash
# Hourly on the collector server: refresh follow-up data, re-export, publish data/public to GitHub
# (which redeploys the site). Safe to re-run: ingest only fetches what is missing.
set -euo pipefail
cd "$(dirname "$0")/.."
export PATH="$HOME/.local/bin:$PATH"

git pull -q --rebase --autostash origin main
uv run python -m pipeline.ingest
uv run python -m pipeline.export

git add data/public
if ! git diff --cached --quiet; then
  git -c user.name="halflife-bot" -c user.email="halflife-bot@users.noreply.github.com" \
    commit -qm "data: publish $(date -u +%Y-%m-%dT%H:%MZ)"
  git push -q origin main
fi
