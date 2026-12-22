# Deploying

## How a release gets out

1. A pull request passes the gate (`check.yml`) and merges into `main`. The gate is not run again if merging changed nothing: `check.yml` sees that this very code passed on its pull request, and is done in seconds. If `main` had moved on in the meantime, or the code came some other way, the whole gate runs.
2. When that passes, `deploy.yml` starts and **waits for your approval** (the protected `production` environment). Approve it in the Actions tab.
3. It moves the `live` branch to that commit. Cloudflare watches `live` and nothing else, builds it, and puts it up. The run on GitHub waits and says how it went.
4. Pages change over within a minute or two (a database that is in use finishes on the old version first), and nobody is signed out. A migration runs by itself, in each database, the first time it is opened after the deploy. A copy of that database is put in the backups bucket first (`before/<who>/`), and a migration that goes wrong changes nothing.

GitHub holds no Cloudflare key: Cloudflare keeps its own. Never push to `live` by hand, since whatever is pushed there goes live without the gate or your approval.

A deploy nobody approved does no harm: the next one takes its place. Leave starting `deploy.yml` by hand for when no automatic run is coming, since each new run replaces the one before it.

By hand, signed in with `pnpm exec cf auth login`:

```sh
DIALED_DOMAIN=coffee.example.com pnpm deploy:live
```

`DIALED_DOMAIN` has to be given every time. Passkeys belong to one address, and a deploy without it would move Dialed to another.

## Rolling back

- **A bad release, no migration:** Cloudflare dashboard › Workers › dialed › Deployments › pick the last good one › Rollback.
- **A bad release after a migration:** roll back the same way, then restore each diary from its `before/` copy ([backup-restore.md](backup-restore.md)).

## Looking at what happened

A deploy: Cloudflare dashboard › Workers › dialed › Deployments › View build history. The site: Logs, or `pnpm exec cf observability tail`. Codes, tokens and addresses are never logged.
