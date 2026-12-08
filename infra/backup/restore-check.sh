#!/bin/sh
# The monthly restore drill, run on the Mac (docs/runbooks/backup-restore.md). It proves
# the newest offsite backup can actually be restored:
#  1. download and decrypt the newest archive;
#  2. integrity_check says ok and foreign_key_check prints nothing;
#  3. every table's row count matches the counts.tsv taken at backup time;
#  4. 20 random photos decrypt and their contents match their names (SHA-256);
#  5. the app's image starts on the restored data and answers /health.
#
#   sh infra/backup/restore-check.sh <age-identity-file> [image]
#
# Needs age, rclone (with the same r2 remote as backup.env, e.g. exported RCLONE_CONFIG_R2_*
# variables), sqlite3 and docker. OFFSITE_DEST defaults to r2:dialed-backups.
set -eu
identity="${1:?usage: restore-check.sh <age-identity-file> [image]}"
image="${2:-ghcr.io/blakthorne/coffee-ratings:latest}"
dest="${OFFSITE_DEST:-r2:dialed-backups}"
work=$(mktemp -d)
trap 'docker rm -f dialed-restore-check >/dev/null 2>&1 || true; rm -rf "$work"' EXIT
pass() { echo "✓ $*"; }
fail() { echo "✗ $*" >&2; exit 1; }

newest=$(rclone lsf "$dest/db/daily" | grep '\.tar\.age$' | sort | tail -n 1)
[ -n "$newest" ] || fail "no archive found in $dest/db/daily"
rclone copyto "$dest/db/daily/$newest" "$work/$newest"
mkdir -p "$work/data"
age -d -i "$identity" "$work/$newest" 2>/dev/null | tar -C "$work/data" -xf -
pass "decrypted $newest"

[ "$(sqlite3 "$work/data/coffee.db" 'pragma integrity_check;')" = "ok" ] || fail "integrity_check"
[ -z "$(sqlite3 "$work/data/coffee.db" 'pragma foreign_key_check;')" ] || fail "foreign_key_check"
pass "integrity and foreign keys"

while IFS="$(printf '\t')" read -r table rows; do
  now=$(sqlite3 "$work/data/coffee.db" "select count(*) from \"$table\";")
  [ "$now" = "$rows" ] || fail "$table has $now rows, expected $rows"
done < "$work/data/counts.tsv"
pass "row counts match ($(wc -l < "$work/data/counts.tsv" | tr -d ' ') tables)"

checked=0
for sha in $(sort -R "$work/data/photos.tsv" | head -n 20); do
  name=$(rclone lsf "$dest/photos" --include "$sha*" | grep -v -- '-thumb' | head -n 1)
  [ -n "$name" ] || fail "photo $sha is not offsite"
  rclone copyto "$dest/photos/$name" "$work/p.age"
  got=$(age -d -i "$identity" "$work/p.age" 2>/dev/null | shasum -a 256 | cut -d' ' -f1)
  [ "$got" = "$sha" ] || fail "photo $sha decrypted to $got"
  checked=$((checked + 1))
done
pass "$checked photos decrypt to their own hash"

rm -f "$work/data/counts.tsv" "$work/data/photos.tsv"
chmod -R a+rwX "$work/data"
# Releases are built for the server's platform only; an Apple Silicon Mac runs them emulated.
docker run -d --platform linux/amd64 --name dialed-restore-check -p 127.0.0.1:3999:3000 -v "$work/data:/data" "$image" >/dev/null
for _ in $(seq 1 60); do
  if curl -fs http://127.0.0.1:3999/health >/dev/null; then pass "the app starts on the restored data"; echo "Restore drill passed."; exit 0; fi
  sleep 1
done
docker logs dialed-restore-check >&2
fail "the app did not answer /health"
