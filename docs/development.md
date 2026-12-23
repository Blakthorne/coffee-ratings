# Development

## Prerequisites

- Node 26 (`.nvmrc`; `nvm use`), pnpm 12.
- For the browser tests: `pnpm exec playwright install chromium webkit` once.

No Cloudflare account is needed: everything runs on Cloudflare's own runtime, locally.

## First run

```sh
pnpm install
cp .dev.vars.example .dev.vars   # put your address in OWNER_EMAIL
pnpm dev                         # http://localhost:5173
```

Type that address and press **Email a code instead**. In development the code is printed in the terminal instead of being emailed. You can then choose a password. The data lives in `.wrangler/` (git-ignored); delete the folder to start over.

## How a request travels

1. **Static files** (`/assets`, `/icons`, the manifest) are served by Cloudflare itself. `build/assets.ts` gathers them, straight from `design/` and `public/`.
2. **The Worker** (`src/worker.ts`) gets everything else. It asks who is signed in and passes the request on.
3. **Accounts** (`src/accounts/`) is one Durable Object: the people, their passwords, codes, passkeys and sessions, and the sign-in pages.
4. **A diary** (`src/diary.ts`) is one Durable Object per person, named by their number, with a SQLite database of its own. It runs the whole app (`src/app.ts`) for that person.

A coffee sent to a friend goes from one diary to the other by a call between the two objects (`src/modules/friends/delivery.ts`). It is the only thing that does. Whatever does not arrive is sent again by the hourly timer.

Photos are in an R2 bucket, in a folder per person. Backups are in another ([backup-restore.md](runbooks/backup-restore.md)).

## Settings

Two secrets, set on the Worker ([first-install.md](runbooks/first-install.md)) or in `.dev.vars`:

| Name          | Meaning                                                                        |
| ------------- | ------------------------------------------------------------------------------ |
| `OWNER_EMAIL` | The one address that can always sign in, and can let others in                 |
| `MAIL_FROM`   | The address codes come from, at a domain set up for Cloudflare's Email Sending |

`DIALED_DOMAIN` is read only when deploying: the address people type.

## Commands

| Command              | What it does                                                                                                      |
| -------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `pnpm check`         | Everything: types, lint, guards, both schemas, design spec, hygiene, every test, the build, and the browser tests |
| `pnpm check:quick`   | The same without the browser tests                                                                                |
| `pnpm test:handlers` | Every page and form, in Node: quick                                                                               |
| `pnpm test:workers`  | The real Worker, its objects, buckets and image binding, on Cloudflare's runtime                                  |
| `pnpm test:e2e`      | The browser tests, on two phones, in parts that share nothing (`pnpm build:e2e` first)                            |
| `pnpm codegen`       | Regenerate the table types after adding a migration                                                               |
| `pnpm db:new <name>` | Create a diary migration. One for accounts goes in `db/accounts/`                                                 |
| `pnpm deploy:live`   | Deploy, when David asks ([deploy.md](runbooks/deploy.md))                                                         |
| `pnpm format`        | Format and fix lint where it is safe                                                                              |

## Layout

```
cloudflare.config.ts  what Dialed is on Cloudflare
build/                gathers the static files
db/migrations/        a diary's tables, dbmate format, add-only
db/accounts/          the accounts' tables, the same way
design/               the design spec: source of truth for every screen
docs/                 domain, decisions, build plan, schema, runbooks
public/               app.js, passkeys.js, home-screen.js, app.css, the manifest and icons
scripts/              check, guards, codegen, icons, the browser tests, deploy
src/
  worker.ts diary.ts app.ts
  accounts/           people, passwords, codes, passkeys, sessions, the sign-in pages
  backup/             the one file format for export, backup and restore
  db/                 Kysely on a Durable Object, migrations, generated types
  domain/             pure rules: grind notation, units, rating, brew families, labels
  photos/             R2 and Cloudflare Images
  time/               the only place that reads the clock
  ui/                 layout, the kx- markup kit, form fields and parsing
  modules/<area>/     routes, queries and views for each screen
test/unit test/db test/handlers test/workers test/e2e
```

## Things that bite

- **Never `db.transaction()`.** A Durable Object has no `BEGIN`. Use `c.var.transaction(async (trx) => …)`.
- **A `LIKE` pattern over 50 bytes is an error** on Cloudflare. Search with `instr(lower(…), lower(…))`.
- **At most 100 values in one query**, so no long `in (…)` lists.
- **The Worker itself has 10 ms of processor time** a request on Cloudflare's free plan. Work belongs in an object, which has 30 seconds, so Dialed keeps fitting there.

## Words

Interface text follows `design/foundations/voice.md`: warm, plain, one or two short sentences. Never "invalid", "error", "required", "failed", "submit" or "data".
