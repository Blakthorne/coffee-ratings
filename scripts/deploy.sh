#!/bin/sh
# Puts Dialed on Cloudflare. Deploying without saying which address it lives at would take
# it off its own domain and open the workers.dev one, where nobody's passkey works, so
# this refuses to guess: DIALED_DOMAIN=coffee.example.com, or DIALED_DOMAIN=workers.dev.
set -eu
cd "$(dirname "$0")/.."
: "${DIALED_DOMAIN:?Say where Dialed lives, such as DIALED_DOMAIN=coffee.example.com}"
[ "$DIALED_DOMAIN" = workers.dev ] && DIALED_DOMAIN=''
export DIALED_DOMAIN
exec pnpm exec cf deploy "$@"
