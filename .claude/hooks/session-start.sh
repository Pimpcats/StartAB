#!/bin/bash
# SessionStart hook for StartAB.
#
# Installs npm dependencies so tests, linters, and builds work in
# Claude Code on the web sessions. Runs synchronously so dependencies
# are guaranteed ready before the session begins.
#
# Designed to run WITHOUT administrator/root privileges: all installs are
# project-local (no `-g` global installs) and npm's cache is forced into a
# user-writable directory, so it never writes to a system location.
set -euo pipefail

# Only run in the remote (Claude Code on the web) environment. Local
# sessions manage their own dependencies.
if [ "${CLAUDE_CODE_REMOTE:-}" != "true" ]; then
  exit 0
fi

cd "$CLAUDE_PROJECT_DIR"

# Keep npm fully within a user-writable cache so no elevated privileges are
# needed. Honors an existing NPM_CONFIG_CACHE if one is already set.
export npm_config_cache="${NPM_CONFIG_CACHE:-${HOME:-$CLAUDE_PROJECT_DIR}/.npm-cache}"
mkdir -p "$npm_config_cache"

# Idempotent project-local install (no global packages, no sudo).
# `npm install` is safe to re-run and benefits from container caching.
echo "[session-start] Installing npm dependencies (user-level, no admin)..."
npm install --no-audit --no-fund

echo "[session-start] Dependencies ready."
