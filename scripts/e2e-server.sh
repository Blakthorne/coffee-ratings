#!/bin/sh
# Serves the Worker built for the browser tests on Cloudflare's own runtime, with an empty
# database in a temporary folder. Run `pnpm build:e2e` first (pnpm check does).
set -eu
cd "$(dirname "$0")/.."
DIALED_STATE_DIR=$(mktemp -d "${TMPDIR:-/tmp}/dialed-e2e.XXXXXX")
export DIALED_STATE_DIR
# Vite allows one preview per project, since two would share their data. These share only
# the finished build, which they read: each has a port and a data folder of its own.
exec pnpm exec vite preview --bypass-lock --mode e2e --host localhost --port "${1:-4320}" --strictPort
