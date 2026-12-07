#!/bin/sh
# Starts the built server for the browser tests: a fresh database in a temporary folder,
# with the test password set. Run `pnpm build` first (pnpm check does).
set -eu
cd "$(dirname "$0")/.."
port="${1:-4320}"
dir=$(mktemp -d "${TMPDIR:-/tmp}/dialed-e2e.XXXXXX")
export DATA_DIR="$dir" PORT="$port" PUBLIC_ORIGIN="http://localhost:$port"
printf 'correct horse battery\n' | node dist/cli.js set-password >/dev/null
exec node dist/server.js
