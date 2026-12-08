# First install

Setting up the server once. Each step is done by hand; it takes about an hour. Replace `coffee.example.com` with the real address everywhere (it never goes in this repo).

## 1. The certificate authority (on the Mac)

```sh
sh scripts/ca/make-root.sh example.com               # once, ever; keys land in ~/.dialed-ca
sh scripts/ca/make-intermediate.sh coffee.example.com
```

The root key stays on the Mac. Back up `~/.dialed-ca` somewhere private and offline (an encrypted USB stick or a password manager's file attachment). Then trust `~/.dialed-ca/root.crt` on each device: [phone-setup.md](phone-setup.md).

The intermediate lasts five years. Put a reminder in your calendar a month before it expires; renewing is running `make-intermediate.sh` again and copying the two files over.

## 2. The VM (on Proxmox)

- Debian 13, 1–2 vCPU, 1 GB RAM, 16 GB disk **on local storage** (SQLite's WAL mode must not sit on network storage). Turn on the QEMU guest agent.
- **CPU type `x86-64-v2-AES` (or `host`)**, not the old `kvm64` default: sharp's image library needs x86-64-v2 and the app will not start without it.
- The quickest path is Debian's generic cloud image (download it to the node's `import` storage, with its SHA-512), a cloud-init drive with your SSH key and DHCP, then resize the disk to 16 GB.
- On a node that is short of memory, give the other VMs a balloon minimum (Hardware › Memory › Minimum) so Proxmox can take memory back from them without a restart.
- Install Docker from Docker's own apt repository, and `unattended-upgrades`.
- Install NetBird and join the VM as its own peer: `netbird up --setup-key <a one-off key>`, or `netbird up` and approve the sign-in link in the browser. A peer added by signing in is tied to your login: turn off **Session Expiration** on its page in the dashboard, or it drops off the network when the session ends.

## 3. NetBird access

In the NetBird dashboard:

- A group for your devices (Mac, iPhone, Android phone) → the VM, TCP 443 and 80.
- A `deploy` group → the VM, TCP 22. The deploy workflow's ephemeral setup key puts its temporary peers in this group ([deploy.md](deploy.md)).
- Nothing else reaches the VM.

## 4. DNS

At the DNS host, add an A record for `coffee.example.com` pointing at the VM's NetBird address (`netbird status` on the VM shows it). It resolves for anyone, but the address only answers over NetBird.

## 5. The files

```sh
sudo mkdir -p /srv/dialed/{data,backups,certs,caddy}
sudo chown 1000:1000 /srv/dialed/data /srv/dialed/backups
```

Copy from this repo: `infra/compose.yml` → `/srv/dialed/compose.yml`, `infra/caddy/Caddyfile` → `/srv/dialed/caddy/Caddyfile`.

Copy from the Mac, with `scp`:
- `~/.dialed-ca/root.crt` → `/srv/dialed/certs/root.crt`
- `~/.dialed-ca/coffee.example.com/intermediate.crt` and `intermediate.key` → `/srv/dialed/certs/`

```sh
sudo chown root:root /srv/dialed/certs/*
sudo chmod 644 /srv/dialed/certs/*.crt
sudo chmod 600 /srv/dialed/certs/intermediate.key   # Caddy runs as root in its container, so it can read it
```

Create `/srv/dialed/.env`:

```sh
SITE_HOST=coffee.example.com
DIALED_TAG=sha-abc1234        # the newest release; later set by the deploy script
BIND_ADDRESS=100.x.y.z        # the VM's NetBird address, from `netbird status`
```

`BIND_ADDRESS` keeps the site on the VPN only: Docker's published ports skip the host's firewall, so without it the site would also answer on the VM's LAN address. Docker must start after NetBird has its address; if Caddy ever fails with "cannot assign requested address" after a reboot, `docker compose up -d caddy` once NetBird is up.

Create `/srv/dialed/backup.env` (mode 600) from `infra/backup/backup.env.example`, as described in [backup-restore.md](backup-restore.md).

## 6. Start it

Install `infra/systemd/dialed.service` as `/etc/systemd/system/dialed.service` and run `systemctl enable dialed.service`: after a reboot it starts the stack only once NetBird has its address, which Caddy binds to.

```sh
cd /srv/dialed
docker compose up -d --wait
docker compose exec app node dist/cli.js set-password
```

Open `https://coffee.example.com` on a device that trusts the root: a normal padlock, no warning, and the sign-in page.

## 7. Check

- `curl -fs https://coffee.example.com/health` on the VM (after `--resolve` to 127.0.0.1) says `{"status":"ok"}`.
- Each device opens the site with a padlock, also after restarting the browser.
- `docker compose logs backup` shows supercronic waiting; run one backup now with `docker compose exec backup dialed-backup`, then see Settings › Backups.
- Run the restore drill once ([backup-restore.md](backup-restore.md)).

## Other homelab services on the same root

Any other service can use the same root: issue it its own intermediate with `make-intermediate.sh <its-host-name>` and put Caddy in front of it with the same `pki` block as `infra/caddy/Caddyfile`. Its certificate is then trusted wherever the root is, with no browser prompt. Keep the old proxy's configuration until the new one is verified, so going back is a stop and a start.

A service that already has a working proxy can keep it instead: copy its intermediate and `root.crt` to the server, and have a small cron script issue the site certificate from the intermediate in place of a self-signed one (leaf and intermediate in the proxy's certificate file; 200 days, renewed twice a year; the previous certificate restored if the proxy refuses the new one). The result is the same: trusted wherever the root is.
