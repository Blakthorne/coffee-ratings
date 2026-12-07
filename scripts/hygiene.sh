#!/bin/sh
# The repo is public. This refuses anything that must never be in it: key material,
# IP addresses, and the real names (hostnames, places, addresses) listed one per line in
# the git-ignored file .hygiene-denylist. Runs over every file git would commit.
set -eu
cd "$(dirname "$0")/.."
fail=0

files=$(git ls-files --cached --others --exclude-standard | grep -vE '^(pnpm-lock\.yaml|design/fonts/|public/icons/.*\.png)$' || true)
[ -z "$files" ] && { echo "Hygiene check passed."; exit 0; }

scan() { # $1 = description, $2 = extended regex
  hits=$(echo "$files" | xargs grep -nIE "$2" 2>/dev/null || true)
  if [ -n "$hits" ]; then
    echo "$1:"
    echo "$hits"
    fail=1
  fi
}

scan "Key material" '-----BEGIN [A-Z ]*PRIVATE KEY-----|AGE-SECRET-KEY-1|AKIA[0-9A-Z]{16}|ghp_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}|xox[abp]-[A-Za-z0-9-]{10,}|sk-[A-Za-z0-9]{32,}'

# IPv4 literals, except loopback, any-address and the documentation ranges.
ips=$(echo "$files" | xargs grep -noIE '(^|[^0-9.v])((25[0-5]|2[0-4][0-9]|1?[0-9]?[0-9])\.){3}(25[0-5]|2[0-4][0-9]|1?[0-9]?[0-9])($|[^0-9.])' 2>/dev/null \
  | grep -vE '127\.0\.0\.1|0\.0\.0\.0|192\.0\.2\.|198\.51\.100\.|203\.0\.113\.' || true)
if [ -n "$ips" ]; then
  echo "IP addresses (use a hostname from the environment instead):"
  echo "$ips"
  fail=1
fi

if [ -f .hygiene-denylist ]; then
  hits=$(echo "$files" | xargs grep -nIiF -f .hygiene-denylist 2>/dev/null || true)
  if [ -n "$hits" ]; then
    echo "Real names from .hygiene-denylist:"
    echo "$hits"
    fail=1
  fi
fi

[ "$fail" -eq 0 ] && echo "Hygiene check passed."
exit "$fail"
