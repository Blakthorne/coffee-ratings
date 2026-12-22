# First install

Setting Dialed up on Cloudflare once. Replace `coffee.example.com` with the real address everywhere (it never goes in this repo).

## 1. Cloudflare

- An account on the **Workers Paid** plan ($5 a month for the whole account, however many sites it runs). Dialed itself fits the free plan; the paid one is what lets it email people who have not each confirmed themselves to Cloudflare.
- A domain whose DNS is on Cloudflare (any plan). Dialed takes one subdomain of it, and nothing else on the domain changes.
- `pnpm exec cf auth login`, then `pnpm exec cf auth whoami` to see that it is the right account.

## 2. The two buckets

```sh
pnpm exec cf r2 buckets create --name dialed-photos
pnpm exec cf r2 buckets create --name dialed-diaries
```

Then have `dialed-diaries` forget old backups by itself (ages are in seconds: 35 and 400 days):

```sh
pnpm exec cf r2 buckets lifecycle replace dialed-diaries --rules '[
  {"id":"nightly","enabled":true,"conditions":{"prefix":"nightly/"},"deleteObjectsTransition":{"condition":{"type":"Age","maxAge":3024000}}},
  {"id":"monthly","enabled":true,"conditions":{"prefix":"monthly/"},"deleteObjectsTransition":{"condition":{"type":"Age","maxAge":34560000}}},
  {"id":"before","enabled":true,"conditions":{"prefix":"before/"},"deleteObjectsTransition":{"condition":{"type":"Age","maxAge":34560000}}}
]'
```

R2 is free up to 10 GB for the whole account and billed after that. Dialed gives each person 1 GB for photos.

## 3. Email

Dashboard › Compute › Email Service › Email Sending › **Onboard Domain**: choose the domain and give Dialed's own subdomain, so its email stands apart from anything else the domain sends. Cloudflare adds the DNS records itself, all under that subdomain. `MAIL_FROM` is an address at it. 3,000 emails a month are included, for the whole account.

## 4. The secrets, and the first deploy

Put the two secrets in a file outside the repo, deploy with it, then delete it:

```sh
DIALED_DOMAIN=coffee.example.com pnpm deploy:live --secrets-file ~/dialed.secrets
```

```
OWNER_EMAIL=…
MAIL_FROM=…
```

Open the address and sign in as the owner.

## 5. Deploying from GitHub

- **On GitHub:** a branch named `live`, made from `main`. Settings › Environments › `production`, with yourself as required reviewer and only `main` allowed. It needs no secrets.
- **On Cloudflare:** Workers › dialed › Settings › Build › **Connect**, and let its GitHub app see this one repository. Then:

| Setting                        | Value                                |
| ------------------------------ | ------------------------------------ |
| Production branch              | `live`                               |
| Builds for other branches      | off                                  |
| Build command                  | (none: the deploy command builds)    |
| Deploy command                 | `pnpm deploy:live`                   |
| Build variable `DIALED_DOMAIN` | the address people type, as a secret |

Cloudflare makes and keeps the key its builds use.

## Bringing a diary from the old server

1. On the old site: Settings › **Download everything**.
2. Put that file in `dialed-diaries` as `restore/1.json`, before the owner first signs in.
3. Copy the photos (`data/photos/*.jpg`) into `dialed-photos` under `1/`.
4. Sign in. Compare the number of coffees, cups and places, and open a photo.

The old server was retired on 2026-12-21. Its files and runbooks are in git, at `cd8b852`.
