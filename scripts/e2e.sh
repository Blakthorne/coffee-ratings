#!/bin/sh
# The browser tests, split into parts that share nothing: each part has its own server and
# its own empty database, on each of the two phones. Needs `pnpm build:e2e` first.
#   sh scripts/e2e.sh             as many parts at a time as the machine has room for
#   E2E_JOBS=2 sh scripts/e2e.sh  or say how many
#   sh scripts/e2e.sh pixel       one phone only
set -eu
cd "$(dirname "$0")/.."
# Shared by every part, each of which runs this script again.
logs=${logs:-$(mktemp -d "${TMPDIR:-/tmp}/dialed-e2e-logs.XXXXXX")}
export logs

part() { # $1 = port, $2 = phone, $3… = spec files
  port=$1 phone=$2
  shift 2
  log="$logs/$port.log"
  if E2E_PORT=$port pnpm exec playwright test --project "$phone" --output "test-results/$port" "$@" >"$log" 2>&1
  then echo "✓ $phone: $* — $(grep -E '^ +[0-9]+ (passed|skipped)' "$log" | tr -s ' \n' ' ')"
  else
    echo "✗ $phone: $*"
    # The server's own chatter is left out unless it is what went wrong.
    grep -v WebServer "$log" || true
    grep -iE 'WebServer.*(error|exception)' "$log" | head -20 || true
    echo "The whole log: $log"
    exit 1
  fi
}

if [ "${1:-}" = part ]; then
  shift
  part "$@"
  exit
fi

# Every spec file has to be in exactly one part; this notices one that was forgotten.
parts='catalog cafes shell insights
cups moving verdicts
native photos recipes
sign-in
friends
first-cup
every-page'
listed=$(echo "$parts" | tr ' ' '\n' | sort)
there=$(ls test/e2e/*.spec.ts | xargs -n1 basename | sed 's/\.spec\.ts$//' | sort)
if [ "$listed" != "$there" ]; then
  echo "scripts/e2e.sh does not list the same specs as test/e2e:"
  printf '%s\n%s\n' "$listed" "$there" | sort | uniq -u
  exit 1
fi

# A part is a server and a browser: about a core and a half. Cores already busy with other
# work are left to it, since tests that crowd a machine only time out.
room() {
  cores=$(getconf _NPROCESSORS_ONLN)
  busy=$(uptime | sed 's/.*load averages*: *//' | tr ',' ' ' | awk '{ print $1 }')
  awk -v c="$cores" -v b="$busy" 'BEGIN { n = int((c - b) / 1.5); print (n < 2 ? 2 : (n > 10 ? 10 : n)) }'
}
jobs=${E2E_JOBS:-$(room)}
echo "Running $jobs parts at a time."

port=4320
for phone in ${1:-iphone pixel}; do
  echo "$parts" | while read -r specs; do
    port=$((port + 1))
    [ "$phone" = pixel ] && offset=10 || offset=0
    # No blank at the end of the line: xargs would join it to the next one.
    echo "$((port + offset)) $phone $(printf 'test/e2e/%s.spec.ts ' $specs)" | sed 's/ $//'
  done
done | xargs -P "$jobs" -L 1 sh scripts/e2e.sh part
