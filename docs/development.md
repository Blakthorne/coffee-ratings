# Development

## Prerequisites

- Node 26 (`.nvmrc`; `nvm use`), pnpm 12.
- For the browser tests: `pnpm exec playwright install chromium webkit` once.
- Docker, to build the image.

## First run

```sh
pnpm install
pnpm cli set-password        # asks twice; stored as an argon2id hash in data/coffee.db
pnpm dev                     # http://localhost:3000
```

The database lives in `data/` (git-ignored). Delete the folder to start over.

## Settings

All optional, read from the environment or a git-ignored `.env`:

| Variable             | Default                 | Meaning                                                                                                |
| -------------------- | ----------------------- | ------------------------------------------------------------------------------------------------------ |
| `PORT`               | `3000`                  | Port to listen on                                                                                      |
| `HOST`               | `127.0.0.1`             | Address to listen on (`0.0.0.0` in the image)                                                          |
| `PUBLIC_ORIGIN`      | `http://localhost:3000` | The address people type. Forms from any other origin are refused; cookies are Secure when it is https. |
| `DATA_DIR`           | `./data`                | Database, photos and pre-migration snapshots                                                           |
| `BACKUP_STATUS_FILE` | unset                   | The backup job's `last-run.json`; Settings warns when it is old                                        |

## Commands

| Command                    | What it does                                                                                                                                                        |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm check`               | Everything, in order: types, lint, code guards, schema lint, generated types, design spec, hygiene, unit tests, build, handler tests, database tests, browser tests |
| `pnpm check:quick`         | The same without the browser tests                                                                                                                                  |
| `pnpm codegen`             | Regenerate `src/db/schema.ts` after adding a migration                                                                                                              |
| `pnpm db:new <name>`       | Create a migration file                                                                                                                                             |
| `pnpm cli migrate`         | Apply migrations without starting the server                                                                                                                        |
| `pnpm cli sign-out-all`    | End every session                                                                                                                                                   |
| `pnpm format`              | Format and fix lint where it is safe                                                                                                                                |
| `docker build -t dialed .` | Build the production image                                                                                                                                          |

## Layout

```
db/migrations/      SQL, dbmate format, add-only
design/             the design spec: source of truth for every screen
docs/               domain, decisions, build plan, schema, runbooks
public/             app.js, app.css, the manifest and icons
scripts/            check, guards, codegen, icons, the browser-test server
src/
  app.ts server.ts cli.ts config.ts
  auth/             password, sessions, sign-in, origin check
  db/               connection, migrations, generated types
  domain/           pure rules: grind notation, units, rating, brew families, labels
  time/             the only place that reads the clock
  ui/               layout, the kx- markup kit, form fields and parsing
  modules/<area>/   routes, queries and views for each screen
test/unit test/db test/handlers test/e2e
```

## Words

Interface text follows `design/foundations/voice.md`: warm, plain, one or two short sentences. Never "invalid", "error", "required", "failed", "submit" or "data".
