#!/bin/sh
# Dialed's nightly backup (docs/runbooks/backup-restore.md). Runs in the backup container.
#
#  1. Snapshot the live database with SQLite's online backup, then check the copy:
#     integrity_check must say ok and foreign_key_check must print nothing.
#  2. Copy new photos into /backups/photos (kept on the server, never deleted).
#  3. Upload each photo not yet offsite, encrypted, one object per photo.
#  4. Encrypt the snapshot, its row counts and the photo list into one archive and upload
#     it to db/daily (and db/weekly, db/monthly, db/yearly on those days), checking the
#     uploaded size. Photos go first, so a restored database never names a photo that
#     is not offsite.
#  5. Trim old copies: 30 days on the server; offsite 14 days, 8 weeks, 12 months, 7 years.
#  6. Write /backups/last-run.json, which the Settings page reads.
#
# Needs: BACKUP_AGE_RECIPIENT (an age public key; the private key never comes here) and
# OFFSITE_DEST (an rclone destination, such as r2:dialed-backups, configured through
# RCLONE_CONFIG_* variables). Nothing unencrypted is ever uploaded.
set -eu

DATA="${DATA_DIR:-/data}"
BACKUPS="${BACKUP_DIR:-/backups}"
: "${BACKUP_AGE_RECIPIENT:?set BACKUP_AGE_RECIPIENT}"
: "${OFFSITE_DEST:?set OFFSITE_DEST}"

STAMP=$(date -u +%Y%m%dT%H%M%SZ)
WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT
mkdir -p "$BACKUPS/db" "$BACKUPS/photos"
log() { echo "$(date -u +%H:%M:%SZ) $*"; }

# Uploads one file and checks the uploaded size matches. Refuses anything not age-encrypted.
put_verified() { # $1 = local file, $2 = remote folder
  head -c 21 "$1" | grep -q '^age-encryption.org/v1' || { log "refusing to upload an unencrypted file: $1"; exit 1; }
  name=$(basename "$1")
  rclone copyto --s3-no-check-bucket "$1" "$2/$name"
  remote=$(rclone size --json "$2/$name" | sed -n 's/.*"bytes":\([0-9]*\).*/\1/p')
  local_size=$(wc -c < "$1" | tr -d ' ')
  [ "$remote" = "$local_size" ] || { log "size check failed for $2/$name ($remote vs $local_size)"; exit 1; }
}

# 1. snapshot and check
SNAP="$BACKUPS/db/coffee_$STAMP.db"
sqlite3 "$DATA/coffee.db" ".timeout 10000" ".backup '$SNAP'"
result=$(sqlite3 "$SNAP" "pragma journal_mode=delete;" "pragma integrity_check;" | tail -n 1)
[ "$result" = "ok" ] || { log "integrity_check said: $result"; exit 1; }
broken=$(sqlite3 "$SNAP" "pragma foreign_key_check;")
[ -z "$broken" ] || { log "foreign_key_check found broken references"; exit 1; }
log "snapshot ok: $(basename "$SNAP")"

mkdir -p "$WORK/archive"
cp "$SNAP" "$WORK/archive/coffee.db"
for t in $(sqlite3 "$SNAP" "select name from sqlite_master where type = 'table' and name not like 'sqlite_%' order by name;"); do
  printf '%s\t%s\n' "$t" "$(sqlite3 "$SNAP" "select count(*) from \"$t\";")"
done > "$WORK/archive/counts.tsv"
sqlite3 "$SNAP" "select sha256 from photos order by sha256;" > "$WORK/archive/photos.tsv"

# 2. photos onto the server's backup disk
if [ -d "$DATA/photos" ]; then
  rsync -a --ignore-existing "$DATA/photos/" "$BACKUPS/photos/"
fi

# 3. photos offsite, each once
touch "$BACKUPS/offsite-photos.txt"
uploaded=0
for f in "$BACKUPS"/photos/*; do
  [ -f "$f" ] || continue
  name=$(basename "$f")
  grep -qxF "$name" "$BACKUPS/offsite-photos.txt" && continue
  age -r "$BACKUP_AGE_RECIPIENT" -o "$WORK/$name.age" "$f"
  put_verified "$WORK/$name.age" "$OFFSITE_DEST/photos"
  rm -f "$WORK/$name.age"
  echo "$name" >> "$BACKUPS/offsite-photos.txt"
  uploaded=$((uploaded + 1))
done
log "photos offsite: $uploaded new"

# 4. the database archive
ARCHIVE="$WORK/coffee_$STAMP.tar.age"
tar -C "$WORK/archive" -cf - . | age -r "$BACKUP_AGE_RECIPIENT" -o "$ARCHIVE"
put_verified "$ARCHIVE" "$OFFSITE_DEST/db/daily"
[ "$(date -u +%u)" = 7 ] && put_verified "$ARCHIVE" "$OFFSITE_DEST/db/weekly"
[ "$(date -u +%d)" = 01 ] && put_verified "$ARCHIVE" "$OFFSITE_DEST/db/monthly"
[ "$(date -u +%m%d)" = 0101 ] && put_verified "$ARCHIVE" "$OFFSITE_DEST/db/yearly"
log "archive offsite: $(basename "$ARCHIVE")"

# 5. retention
find "$BACKUPS/db" -name 'coffee_*.db' -mtime +30 -delete
rclone delete --min-age 14d "$OFFSITE_DEST/db/daily" 2>/dev/null || true
rclone delete --min-age 56d "$OFFSITE_DEST/db/weekly" 2>/dev/null || true
rclone delete --min-age 365d "$OFFSITE_DEST/db/monthly" 2>/dev/null || true
rclone delete --min-age 2557d "$OFFSITE_DEST/db/yearly" 2>/dev/null || true

# 6. tell the app
bytes=$(wc -c < "$ARCHIVE" | tr -d ' ')
printf '{"finishedAt":"%s","ok":true,"archive":"%s","bytes":%s,"photosUploaded":%s}\n' \
  "$(date -u +%Y-%m-%dT%H:%M:%S.000Z)" "$(basename "$ARCHIVE")" "$bytes" "$uploaded" > "$BACKUPS/last-run.json.tmp"
mv "$BACKUPS/last-run.json.tmp" "$BACKUPS/last-run.json"
log "done"
