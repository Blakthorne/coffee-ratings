# Deploying

## How a release gets out

1. A pull request merges into `main`. `check.yml` runs the gate.
2. When it passes, `release.yml` builds the app and backup images and pushes them to GitHub's registry as `sha-<commit>` and `latest`.
3. `deploy.yml` starts and **waits for your approval** (the protected `production` environment). Approve it in the Actions tab.
4. The runner joins NetBird as a temporary peer, connects to the server over SSH, and runs `/usr/local/sbin/dialed-deploy sha-<commit>`. That script pulls the images, switches `.env` to the new tag, starts the containers and waits for the health check. If the app does not come up healthy, it switches back to the previous tag.
5. On start-up, if the release brings a migration, the app copies the database to `/srv/dialed/data/snapshots/` and checks the copy before migrating.

The workflow log prints no addresses, host names or peer lists.

## One-time setup

### On the server

```sh
sudo adduser --disabled-password --gecos "" deploy
sudo install -m 755 -o root -g root infra/deploy/dialed-deploy /usr/local/sbin/dialed-deploy   # copied from this repo
echo 'deploy ALL=(root) NOPASSWD: /usr/local/sbin/dialed-deploy' | sudo tee /etc/sudoers.d/dialed-deploy
sudo chmod 440 /etc/sudoers.d/dialed-deploy
```

Make a key pair for the deploy user (on the Mac): `ssh-keygen -t ed25519 -f dialed-deploy -C dialed-deploy -N ""`. On the server, put the public key in `/home/deploy/.ssh/authorized_keys`, restricted to the one script:

```
command="sudo /usr/local/sbin/dialed-deploy \"$SSH_ORIGINAL_COMMAND\"",no-port-forwarding,no-agent-forwarding,no-X11-forwarding,no-pty ssh-ed25519 AAAA… dialed-deploy
```

### In NetBird

Create a setup key that is **ephemeral** and **reusable**, with auto-assigned group `deploy`. Ephemeral peers are removed shortly after they disconnect.

### In GitHub

- Settings › Environments › New environment `production`: add yourself as a **required reviewer**, and allow only the `main` branch.
- In that environment, add the secrets:

| Secret               | Value                                                                                                                                                     |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `NETBIRD_SETUP_KEY`  | the ephemeral setup key                                                                                                                                   |
| `DEPLOY_HOST`        | the server's NetBird name or address                                                                                                                      |
| `DEPLOY_SSH_KEY`     | the private key `dialed-deploy`                                                                                                                           |
| `DEPLOY_KNOWN_HOSTS` | the output of `ssh-keyscan -t ed25519 <host>` run from a NetBird device, checked against `ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub` on the server |

- After the first release, make both packages (`coffee-ratings`, `coffee-ratings-backup`) public under Packages, so the server can pull them without a token.

## Rolling back

- **A bad release, no migration:** Actions › deploy › Run workflow, with the previous tag (see `/srv/dialed/deploys.log`). Approve it.
- **A bad release after a migration:** stop the app, put back the snapshot from just before, then deploy the previous tag:

```sh
cd /srv/dialed && docker compose stop app
ls data/snapshots/                                  # coffee_<stamp>_pre-migrate.db
mv data/coffee.db data/coffee.db.bad
rm -f data/coffee.db-wal data/coffee.db-shm         # or SQLite replays them onto the restored file
cp data/snapshots/coffee_<stamp>_pre-migrate.db data/coffee.db
sudo /usr/local/sbin/dialed-deploy sha-<previous>
```

## Deploying by hand

On the server: `sudo /usr/local/sbin/dialed-deploy sha-<commit>`.
