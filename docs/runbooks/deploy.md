# Deploying

## How a release gets out

1. A pull request merges into `main`. `check.yml` runs the gate.
2. When it passes, `deploy.yml` starts and **waits for your approval** (the protected `production` environment). Approve it in the Actions tab.
3. It builds the Worker and puts it on Cloudflare. The new version answers the next request; nobody is signed out.
4. A migration runs by itself, in each database, the first time it is opened after the deploy. A copy of that database is put in the backups bucket first (`before/<who>/`), and a migration that goes wrong changes nothing.

GitHub hides the address and the account wherever the log would print them.

By hand, signed in with `pnpm exec cf auth login`:

```sh
DIALED_DOMAIN=coffee.example.com pnpm deploy:live
```

`DIALED_DOMAIN` has to be given every time. Passkeys belong to one address, and a deploy without it would move Dialed to another.

## Rolling back

- **A bad release, no migration:** Cloudflare dashboard › Workers › dialed › Deployments › pick the last good one › Rollback.
- **A bad release after a migration:** roll back the same way, then restore each diary from its `before/` copy ([backup-restore.md](backup-restore.md)).

## Looking at what happened

Cloudflare dashboard › Workers › dialed › Logs, or `pnpm exec cf observability tail`. Codes, tokens and addresses are never logged.
