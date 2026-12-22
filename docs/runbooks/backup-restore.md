# Backups and restoring

## What runs

Every night at 08:00 UTC (3 AM in New York, 4 AM in summer) the Worker's timer asks accounts, and then each diary, to write itself into the `dialed-diaries` bucket as one JSON file. It is the same file as **Settings › Download everything**, so any export can be read back in too.

| In the bucket                   | What                                           | Kept       |
| ------------------------------- | ---------------------------------------------- | ---------- |
| `nightly/<who>/2026-12-22.json` | every night                                    | 35 days    |
| `monthly/<who>/2026-12.json`    | the first of each month                        | 400 days   |
| `before/<who>/<moment>.json`    | just before a migration or a restore           | 400 days   |
| `restore/<who>.json`            | put there by you, read back in within the hour | until used |

`<who>` is a person's number (yours is `1`) or `accounts`. The bucket's lifecycle rules do the forgetting ([first-install.md](first-install.md)).

Settings › Backups shows the last one. The owner sees a warning when it is more than 36 hours old.

Photos live in the `dialed-photos` bucket and are not copied anywhere else. R2 keeps several copies of each file itself; nothing in Dialed deletes a photo that is in use.

## Restoring a diary

Copy the file you want to `restore/<number>.json`. Within the hour the timer puts it in place of what is there now, after saving that under `before/`, and removes the file.

```sh
pnpm exec cf r2 objects get nightly/1/2026-12-22.json --bucket-name dialed-diaries > diary.json
pnpm exec cf r2 objects put restore/1.json --bucket-name dialed-diaries --file diary.json
```

A file that cannot be read back changes nothing: it stays in `restore/`, and the log says why.

`restore/accounts.json` does the same for the list of people and their passkeys. Passwords are in no backup, so everyone then signs in with a code or a passkey, and chooses a password again.

## If everything is gone

Deploy to an empty account ([first-install.md](first-install.md)), but put the newest `accounts` file and each diary's file in `restore/` before anyone opens the site. A database opened for the first time looks there at once.

## The drill

Once a month, and after any release with a migration: download last night's file for diary 1, run `pnpm dev`, put the file in the local bucket as `restore/1.json` with `--local`, and sign in. Your coffees should be there.
