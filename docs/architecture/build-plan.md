# Build plan and progress

The milestones from the approved plan, each one branch and one pull request merged by David. Branches are stacked: each starts from the one before. This page is updated as work lands, so anyone (or any session) can pick up where it stopped.

## Progress

| #   | Milestone                                                    | Branch                | State        |
| --- | ------------------------------------------------------------ | --------------------- | ------------ |
| 0   | Foundations                                                  | `m0-foundations`      | Merged       |
| 1   | Gear and catalog                                             | `m1-gear-catalog`     | Merged       |
| 2   | Home cups                                                    | `m2-home-cups`        | Merged       |
| 3   | Go live (code: compose, Caddy, backups, workflows, runbooks) | `m3-go-live`          | Merged; live |
| 4   | Verdicts and finding things                                  | `m4-verdicts-search`  | Merged       |
| 5   | Cafés                                                        | `m5-cafes`            | Merged       |
| 6   | Named recipes                                                | `m6-recipes`          | Merged       |
| 7   | Photos                                                       | `m7-photos`           | Merged       |
| 8   | Insights                                                     | `m8-insights`         | Merged       |
| 9   | Export and hardening                                         | `m9-export-hardening` | Merged       |

After the milestones, changes David asks for go up one branch and pull request each:

| Change                                                                                                             | Branch           | State        |
| ------------------------------------------------------------------------------------------------------------------ | ---------------- | ------------ |
| Moving between screens, the lit cup, the Log word, names for Other (spec 1.2.0)                                    | `smoother-moves` | Merged       |
| Feeling like an app on a phone, a verdict for each bag, a photo and a repeat coffee on Add a coffee (spec 1.3.0)   | `native-feel`    | Merged       |
| Moving to Cloudflare Workers: a diary per person, codes by email and passkeys, photos and backups in R2            | `cloudflare`     | Merged; live |
| A step on the way in that puts Dialed on the home screen (spec 1.5.0)                                              | `home-screen`    | Merged; live |
| A way in for friends with little gear: a first cup before any gear, a drip machine, Weights and times (spec 1.6.0) | `for-friends`    | Merged       |
| Signing in with an email address and a password, beside codes and passkeys (spec 1.7.0)                            | `passwords`      | Merged; live |
| Weights and times in a Measuring group of its own on a first brewer (spec 1.8.0)                                   | `passwords`      | Merged; live |
| Sending a friend a coffee or a café, with a note and photos, and hearing back (spec 1.9.0)                         | `send-a-coffee`  | In review    |

Outside the repo: the plan's Step 0 on the homelab (lengthening an existing service's certificate) was done on 2026-12-06.

## Waiting on David

Nothing. Every milestone's done-when has been checked, the real phones included (2026-12-07).

## Milestone 9 — Export and hardening

Done when: a full export downloads; the accessibility scan is clean in both mobile browsers.

- [x] Download everything as JSON (stored units, documented in the file; no password or sessions) and the cups as CSV (everyday units)
- [x] Security headers on every response: a content security policy with no inline scripts and no eval, no framing, nosniff, a strict referrer policy, HSTS on https
- [x] Signed-in devices: each one listed with when it was last used; sign one out, or every other
- [x] The accessibility pass: a crawl of every kind of page the app links to, on both phones, with axe, the sideways-scroll check, and no policy violations or script errors allowed

## Milestone 8 — Insights

Done when: the page shows average and count per origin, process, variety, roast, roaster, brew family and flavor, and hides groups with too few cups.

- [x] Bar rows by origin, process, variety, roast, roaster (each coffee counted once, by its verdict or else its home-cup average) and by brew family and flavor (per cup); groups under three cups left out
- [x] Your favorites: the top five coffees
- [x] Origin, process, variety and roaster rows lead to the matching coffees (search now covers varieties too)
- [x] The blank label until there are enough cups

## Milestone 7 — Photos

Done when: on both real phones, take a photo from the form and see its thumbnail before saving; the upload is under about 1 MB.

- [x] Photo input on the cup, café cup, coffee and place forms; each photo uploads as soon as it is chosen, shrunk to 2048 px in the browser, with its own spinner; Save waits for uploads still on their way
- [x] The server re-encodes every photo as JPEG, turns it upright, strips all metadata (location included), names it by its SHA-256 and makes a 480 px thumbnail; it says plainly when a format can't be read
- [x] Photo strips on a coffee's, a place's and a cup's page
- [x] Uploads never attached are swept after a day
- [x] Tests: the done-when in both browser profiles, and by David on both real phones after go-live

## Milestone 6 — Named recipes

Done when: a new bag can start from "Hoffmann 1-cup V60".

- [x] Save a cup as a recipe (from a cup's More menu), with its brewer, grinder, grind and numbers, all editable
- [x] Recipes under Settings, with the blank label on day one; edit and delete
- [x] The cup form's Recipe row offers the brew family's recipes; choosing one fills the recipe from it, and the cup remembers it
- [x] Tests: the done-when on both phones

## Milestone 5 — Cafés

Done when: a café cup takes four taps from recent places, and never appears in a dial-in table.

- [x] Places: favorites (once visited), want to visit, visited; a place's page with its cups; add, edit, delete when unused
- [x] The café cup: place (recent first, or a new one typed in), drink, milk, iced, the coffee if known (linked when it matches one of yours), price, and the same rating and tasting as a home cup
- [x] The next café cup starts from the last one; order again from a cup's page
- [x] Tests: the four taps on both phones; café cups kept out of coffee histories

## Milestone 4 — Verdicts and finding things

Done when: "What did I think of that Kenyan, and what grind worked?" is answered in a few taps.

- [x] The verdict: rating, buy again and a note; asked for when a bag is finished; it leads in lists and on the label
- [x] Want to try (switch on the coffee, filter on the list; cleared once there is a verdict)
- [x] Search by name, roaster, country, region, producer or process; filter chips for want to try, buy again, open bags and 8 and up; the list refreshes in place and the address keeps the search
- [x] Best and average on the label, the best cup marked in the history (milestone 2)

## Milestone 3 — Go live

Done when: no trust prompt, ever, on the Mac, the iPhone and the Android phone, also after a browser restart and a certificate renewal; Dialed on both home screens; the restore drill passes; the other homelab service opens with a padlock.

Code (done):
- [x] `infra/compose.yml`: the app with no outbound network and a read-only filesystem, Caddy, the backup job
- [x] `infra/caddy/Caddyfile` and `scripts/ca/`: the root and per-server intermediates, name-constrained; checked locally end to end
- [x] `infra/backup/`: nightly encrypted backups to R2 with size checks and retention, and the monthly restore drill; checked locally end to end
- [x] Settings › Backups, with a warning after 36 hours
- [x] `release.yml` (images to GHCR after the gate passes on main) and `deploy.yml` (approval, temporary NetBird peer, pinned SSH host key, one root-owned script, automatic rollback)
- [x] Runbooks: first install, deploy, backup and restore, phone setup

Go-live (2026-12-06):
- [x] The VM made from the Debian cloud image, provisioned per `first-install.md`, joined to NetBird, with the stack started once NetBird is up (`infra/systemd/dialed.service`)
- [x] The DNS record, the CA (root on the Mac, intermediate on the server) and HTTPS answering with the private root
- [x] The `production` environment's host and pinned host key; the deploy key's one script checked with a good and a bad tag
- [x] The deploy key and an ephemeral, reusable NetBird setup key as secrets; a deploy approved and run end to end
- [x] The app password; the root trusted on the Mac, the iPhone and the Android phone; Dialed signed in on both home screens
- [x] The R2 bucket and a token for that bucket only; the first backup uploaded; the restore drill passed on the Mac
- [x] An offline copy of the CA folder and the backup identity
- [x] The other homelab service on the same root: it keeps its own proxy, and its certificate now comes from its own intermediate (decisions, 2026-12-07)
- [x] The monthly restore drill runs itself from David's Mac (backup-restore.md)

## Milestone 2 — Home cups

Done when: a repeat cup (tap the bag, nudge the grind, tap a rating, save) takes under 20 seconds in both mobile browsers; the previous cup's "next time" line shows; each family saves only its own fields.

- [x] The cup form for pour-over, immersion, espresso, capsule and other: steppers, grind in the grinder's notation, rating, extraction, strength, flavors (the roaster's notes first), notes, next time
- [x] Prefill: a chosen cup → the last cup of this bag on this brewer → the last cup on this brewer → family defaults; grind from the grinder's last cup, labelled when it came from another coffee
- [x] Changing the brewer or grinder fetches the form again with the right rows
- [x] Rate later (Home's "Not rated yet"), brew again, edit, delete
- [x] A coffee's cup history per brew family, best cup marked; a bag's cups; a cup's page
- [x] Tests: every family's fields; the repeat cup in four taps on both phones



## Milestone 1 — Gear and catalog

Done when: add a dotted-notation grinder and watch `0.9.9` step to `1.0.0`; add a coffee and its first bag in one form, without zooming, in under 30 seconds.

- [x] Gear: brewers (family decides the cup form's rows) and grinders (number with a step, or dotted with bases; notation frozen once cups use it)
- [x] Coffees: list with the blank label, quick add with the first bag, full edit (origin, varieties, roast, roaster's notes), delete when it has no cups
- [x] Coffee page: the Coffee label, About, Bags
- [x] Bags: add, edit, finish, delete when unused; capsules counted for a sleeve
- [x] Roaster details; Settings hub, units and time zone, change password, sign out
- [x] Tests: handler tests for every form; browser test of the done-when on both phones



## Milestone 0 — Foundations

Done when: sign in and see the empty home with its bottom nav and no sideways scroll; `pnpm check` passes; the container answers `/health`.

- [x] Node 26 alongside 24 (`.nvmrc`)
- [x] Tooling: TypeScript, Biome, Vitest, Playwright, guards, `pnpm check`
- [x] First migration (the full schema) and generated types
- [x] App shell: layout, tab bar, Log sheet, toasts, not-found and error pages
- [x] Sign-in: one password set from the command line, 13-month sessions, origin check, throttle
- [x] Manifest and icons
- [x] Docs: CLAUDE.md, domain, decisions, schema, development
- [x] Image build and `/health` in the container (read-only root filesystem)
- [x] `check.yml`
