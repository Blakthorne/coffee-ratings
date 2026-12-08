# Backups and restoring

## What runs

Every night at 03:17 (the backup container's `TZ`), `infra/backup/backup.sh`:

1. snapshots the live database with SQLite's online backup and checks the copy (`integrity_check` says ok, `foreign_key_check` prints nothing);
2. copies new photos into `/srv/dialed/backups/photos` on the server;
3. uploads each photo not yet offsite, encrypted, one object per photo (never deleted offsite, so the free 10 GB lasts);
4. encrypts the snapshot, its row counts and its photo list into one archive and uploads it to `db/daily` (plus `db/weekly` on Sundays, `db/monthly` on the 1st, `db/yearly` on Jan 1), checking the uploaded size;
5. keeps 30 days of snapshots on the server, and offsite 14 days, 8 weeks, 12 months and 7 years;
6. writes `/srv/dialed/backups/last-run.json`.

Settings › Backups shows the last one; a warning appears there when it is more than 36 hours old. Nothing unencrypted is ever uploaded: the script refuses a file that is not age-encrypted.

## Setting it up

### The age key pair (on the Mac)

```sh
age-keygen -pq=false -o ~/.dialed-ca/backup-identity.txt     # classic X25519: the server's age reads it
age-keygen -y ~/.dialed-ca/backup-identity.txt                # the public key, for backup.env
```

The private identity stays off the server. Keep a copy wherever `~/.dialed-ca` is backed up.

### The R2 bucket (in Cloudflare)

- Create a bucket, e.g. `dialed-backups`.
- Create an R2 API token with **Object Read & Write** on that bucket only.

### backup.env (on the server)

Copy `infra/backup/backup.env.example` to `/srv/dialed/backup.env`, fill in the public key, the account's R2 endpoint and the token's key pair, then `chmod 600`. Restart: `docker compose up -d backup`.

Run one now and look at the result:

```sh
docker compose exec backup dialed-backup
cat /srv/dialed/backups/last-run.json
```

## Restoring on the server

From the server's own snapshots (fastest):

```sh
cd /srv/dialed
docker compose stop app
mv data/coffee.db data/coffee.db.before-$(date -u +%Y%m%dT%H%M%SZ)
rm -f data/coffee.db-wal data/coffee.db-shm           # or SQLite replays them onto the restored file
cp backups/db/coffee_<stamp>.db data/coffee.db
rsync -a backups/photos/ data/photos/
chown -R 1000:1000 data
docker compose up -d app
```

From offsite (the server's disk is gone): on the Mac, download and decrypt the newest archive (`rclone copy r2:dialed-backups/db/daily/<name> .` then `age -d -i ~/.dialed-ca/backup-identity.txt <name> | tar -xf -`), copy `coffee.db` to the new server's `data/`, and decrypt the photos the same way into `data/photos/` (drop the `.age` ending).

## The monthly drill (on the Mac)

```sh
export RCLONE_CONFIG_R2_TYPE=s3 RCLONE_CONFIG_R2_PROVIDER=Cloudflare \
  RCLONE_CONFIG_R2_ENDPOINT=https://<account-id>.r2.cloudflarestorage.com \
  RCLONE_CONFIG_R2_ACCESS_KEY_ID=… RCLONE_CONFIG_R2_SECRET_ACCESS_KEY=…
sh infra/backup/restore-check.sh ~/.dialed-ca/backup-identity.txt
```

Or read the R2 settings straight from the server, so the token is never typed or shown (Docker Desktop must be running; replace `<server>` with the server's name):

```sh
bash -c 'x=$(ssh <server> "sudo grep ^RCLONE_CONFIG_R2_ /srv/dialed/backup.env" </dev/null)
  set -a; eval "$x"; set +a
  exec sh infra/backup/restore-check.sh ~/.dialed-ca/backup-identity.txt'
```

Keep the `eval` form. The shorter `. <(ssh …)` reads nothing in macOS's bash, so the drill runs with no keys and fails as unauthorized.

It downloads the newest archive, decrypts it, checks integrity and foreign keys, compares every table's row count with the count taken at backup time, decrypts 20 random photos and checks each against its name, then starts the app's image on the restored data and asks for `/health`. Run it monthly and after any release with a migration. On David's Mac it runs itself at 10:00 on the 1st of each month (a launchd job kept outside the repo, because it names the server) and reports by notification, with the details in `~/Library/Logs/dialed-restore-drill.log`.
