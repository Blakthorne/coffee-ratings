#!/bin/sh
# The gate every change passes: pnpm check (everything) or pnpm check:quick (all but the
# browser tests). Steps that do not depend on each other run side by side; every one of
# them runs even if another fails, and any failure fails the gate.
set -eu
cd "$(dirname "$0")/.."
mode="${1:-full}"
logs=$(mktemp -d "${TMPDIR:-/tmp}/dialed-check.XXXXXX")
trap 'rm -rf "$logs"' EXIT

heading() { printf '\n\033[1m▸ %s\033[0m\n' "$1"; }

start() { # $1 = a name, $2 = the pnpm script to run
  (
    if pnpm -s "$2" >"$logs/$2.log" 2>&1; then echo ok >"$logs/$2.result"; fi
  ) &
  steps="$steps
$2|$1"
}

finish() { # waits for everything started, then shows each in turn
  wait
  bad=0
  while IFS='|' read -r script name; do
    [ -n "$script" ] || continue
    if [ -f "$logs/$script.result" ]; then
      printf '\033[32m✓\033[0m %s\n' "$name"
    else
      heading "$name"
      cat "$logs/$script.log"
      bad=1
    fi
  done <<EOF
$steps
EOF
  [ "$bad" -eq 0 ] || { printf '\n\033[1;31mSomething needs a look.\033[0m\n'; exit 1; }
}

steps=''
start "Types" typecheck
start "Lint and format" lint
start "Code guards" guards
start "Schema lint" schema:lint
start "Generated types are current" codegen:check
start "Design spec" design:check
start "Hygiene" hygiene
start "Unit tests" test:unit
start "Database tests" test:db
start "Handler tests" test:handlers
start "Tests on Cloudflare's runtime" test:workers
finish

heading "Build"
pnpm -s build
# The browser tests read sign-in codes from a page of their own. It must never go live.
if grep -rq 'test-code' .cloudflare/output/v1/workers/default/bundle/index.js; then
  echo "The build for release still holds the browser tests' way of reading codes."
  exit 1
fi

if [ "$mode" != "quick" ]; then
  heading "Browser tests"
  pnpm -s build:e2e >"$logs/e2e.log" 2>&1 || { cat "$logs/e2e.log"; exit 1; }
  pnpm -s test:e2e
  # What is left on disk is the build for release, not the one for the tests.
  pnpm -s build >/dev/null
fi
printf '\n\033[1;32mAll checks passed.\033[0m\n'
