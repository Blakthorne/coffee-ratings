#!/bin/sh
# The gate every change passes: pnpm check (everything) or pnpm check:quick (all but
# the browser tests). Steps run in order and stop at the first failure.
set -eu
cd "$(dirname "$0")/.."
mode="${1:-full}"

step() {
  printf '\n\033[1m▸ %s\033[0m\n' "$1"
  shift
  "$@"
}

step "Types" pnpm -s typecheck
step "Lint and format" pnpm -s lint
step "Code guards" pnpm -s guards
step "Schema lint" pnpm -s schema:lint
step "Generated types are current" pnpm -s codegen:check
step "Design spec" pnpm -s design:check
step "Hygiene" pnpm -s hygiene
step "Unit tests" pnpm -s test:unit
step "Build" pnpm -s build
step "Handler tests" pnpm -s test:handlers
step "Database tests" pnpm -s test:db
if [ "$mode" != "quick" ]; then
  step "End-to-end tests" pnpm -s test:e2e
fi
printf '\n\033[1;32mAll checks passed.\033[0m\n'
