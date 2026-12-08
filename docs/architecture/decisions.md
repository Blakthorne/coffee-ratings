# Decisions

Each entry: the date, what was decided, and why. Newest last. The approved project plan is the baseline; this file records where the build departs from it or settles something it left open.

## 2026-12-06 — The design spec wins over the plan

The design spec in `design/` was decided with David after the plan was approved. Where they differ, the spec wins: classes are prefixed `kx-` and the app links `design/interactive/components.css` and `components.js` directly; the rating control shows numbers only (the scale's words live in `docs/domain.md`); flash messages are server-rendered `.kx-toast` elements; words follow `design/foundations/voice.md`.

## 2026-12-06 — Everything written fresh

No code is copied from David's other projects. The patterns the plan names (form handling, list parameters, the code guards) are written here from scratch.

## 2026-12-06 — No Vite

The client has nothing to bundle: the design system's CSS and JS, htmx and two small app files are served as they are, each under a content-hash version so browsers can cache them for a year. The server is compiled by `tsc` (`pnpm build`), and `tsx` runs it in development. One build tool fewer.

## 2026-12-06 — Migrations are applied by the app

`src/db/migrate.ts` applies `db/migrations/*.sql` in dbmate's file and table format, so the image needs no dbmate binary and start-up can snapshot and check the database first. dbmate stays a development tool (`pnpm db:new`); the first migration was confirmed to run under dbmate's bundled SQLite too.

## 2026-12-06 — Platform checks from the plan's risk list

Checked on Node 26.14 at milestone 0:
- `better-sqlite3` 13.2.0 loads and runs (SQLite 3.54.1); `kysely-codegen` 0.20 works with it despite its stated peer range. No fallback to 12.11.1 needed.
- `crypto.argon2` is available, so passwords use argon2id. No scrypt fallback needed.
- Node 26 has `Temporal` built in, but TypeScript 5.9 has no types for it, so `src/time/time.ts` keeps `temporal-polyfill` as the plan says.

## 2026-12-06 — Flash messages

After a save the server redirects with `?done=<key>` and the page it lands on renders a toast (`src/ui/toasts.ts`). `public/app.js` then removes the key from the address, so a reload does not repeat the toast. No flash cookie.

## 2026-12-06 — Forms through htmx

Forms post with `hx-post` and swap the whole body. A form with problems comes back as status 422 and is swapped in, with focus on the first field that needs a look; a success answers htmx with `HX-Redirect` (a normal 303 without scripts). A lost connection leaves the form on screen with the "Couldn't reach Dialed" banner from `design/patterns/states.md`.

## 2026-12-06 — Milestones as stacked branches

Each milestone is one branch and one pull request, as planned. Because David merges them, each branch starts from the previous one (`m0-foundations` from `design-spec`, `m1-gear-catalog` from `m0-foundations`, …) so work can continue while earlier ones wait for review.

## 2026-12-06 — App icon is a stand-in

The icon (`scripts/make-icons.ts`) is the Coffee label's rule and diamond in Dialed's colors. It is a stand-in until David approves an icon, as anything visible needs his approval.

## 2026-12-06 — The cup form's brewer and grinder reload the form

Choosing another brewer changes which rows a cup has and where its numbers come from, so the form is fetched again for the new brewer (and likewise for the grinder) instead of hiding rows in the browser. Anything typed before the change is not kept; the brewer is normally the first thing chosen.

## 2026-12-06 — When a cup was drunk

A new cup is logged for now (today, the current time where David is). The date and time can be changed on the cup's edit page, in a small "When" group of two row fields. The spec's cup form has no such group; it is built only from existing field components. To confirm with David.

## 2026-12-06 — More flavors

Beside the flavor chips (the roaster's notes first, then those tasted lately), a "More flavors" text field takes any other flavor by name, which joins the vocabulary. Built from the existing text field; to confirm with David.

## 2026-12-06 — Caddy gets the root certificate without its key

The plan's Caddyfile gave Caddy the intermediate's key as a stand-in for the root key. Caddy 2.11 refuses that ("private key does not match issuer public key"). It accepts the root certificate with no key at all when an intermediate pair is configured, so that is what `infra/caddy/Caddyfile` does. Checked locally with a throwaway CA: Caddy issued a 12-hour site certificate with server-auth usage and the host name as SAN, and the chain verified against the root. The root key never leaves the Mac.

## 2026-12-06 — Backups use rclone and classic age keys

Uploads go through rclone (configured only by environment variables), which checks each object's size after upload. The backup image's age (Alpine's 1.2) cannot encrypt to the post-quantum keys that age 1.4 makes by default, so the runbook generates the key pair with `age-keygen -pq=false`. The whole backup was run locally against a local folder standing in for R2, and the restore drill passed against it.

## 2026-12-06 — Search and filters on the Coffees list

The spec's Coffees page has a search; the plan adds filters. Filters are four chips under the search (want to try, buy again, open bags, 8 and up), built from the flavor-chip component, and roaster, country, region, producer and process are all found by the search instead of separate pickers. The list refreshes in place through htmx and the address keeps the search, so Back works. To confirm with David: chips borrowed from flavors carry their "+" mark.

## 2026-12-06 — Photos are re-encoded and stripped

Every upload is decoded and written again as JPEG (quality 82, at most 2048 px), so no metadata survives: a phone photo's location never reaches the server's disk or the backups. Files are named by the SHA-256 of what was written, so the same photo is stored once. Uploads happen as soon as a photo is chosen, before the form is saved; a file no photo row points at is removed by a sweep after a day.

## 2026-12-06 — The content security policy

`script-src 'self'` with htmx's eval turned off: no inline script anywhere. Images allow `data:` because the design system draws its icons as CSS masks of inline SVG (a first draft without it hid every icon; the browser tests now fail on any policy violation), and `blob:` for a photo's preview while it uploads. Style attributes are allowed (`'unsafe-inline'` for styles only) because the design system passes data such as a bar's length through them.

## 2026-12-06 — Security review

A separate review of the finished code found nothing critical or high. Fixed: a sign-in redirect that a tab character could send off the site (`isLocalPath` now refuses control characters and backslashes); parallel password guesses slipping past the throttle (each try is now counted before the slow check); the password-change form now shares the throttle; the deploy script's tag check could be fooled by a newline (now checked character by character, and `.env` is rewritten without sed); CSV cells that would run as spreadsheet formulas are quoted; form bodies are limited to 1 MB; image decoding is capped at 64 megapixels; Caddy's ports bind to the NetBird address only (`BIND_ADDRESS`).

Kept on purpose: the sign-in throttle is one counter in memory. Someone who can reach the site could make the next sign-in wait up to five minutes, and a restart resets it. For one person behind a VPN that is the right trade; per-address counting would mean trusting proxy headers.

## 2026-12-06 — David's answers on the open design questions

Approved as built: the app icon (the label's rule and diamond), the When group on a cup's edit page, the More flavors field, and the filter chips on Coffees. The design spec records them as version 1.1.0. Commits keep the global git email; David doesn't mind it being public.

## 2026-12-07 — The other homelab service keeps its proxy

The plan put Caddy in front of the other homelab service. It already had a working proxy with a plain configuration, so it keeps it, and only the certificate changes: a cron script issues it from the service's own name-constrained intermediate instead of self-signing it (200-day certificates renewed twice a year; the previous one is put back if the proxy refuses the new one). It is trusted wherever the root is, with nothing new to run and no handover of ports. The old self-signing script stays on the server for going back.

## 2026-12-07 — Moving between screens, a lit cup, and names for Other

David asked for smoother moves between screens and saves, a better-sitting Log button, free text when a list's Other is chosen, and Process stacked like Country. He chose from rendered options; the design spec records the result as version 1.2.0.

- **Moves are cross-document view transitions**, not a single-page app. Every page is still its own address and its own load; the browser keeps the old page up until the new one is ready, so nothing blinks. `components.css` holds the motion, and `public/transitions.js` (loaded in the head, not deferred, so it is listening before the first render) marks how the two pages relate: a form rising or dropping away, a page deeper or back up, otherwise a fade through. It tells deeper from back by each page's Back link, so it needs no list of routes. A `rel="expect"` link holds the first render until the page is read to its end, so the tab bar is in the new picture. Both phones' browsers (Safari 18.2+ and Chrome 126+) run them; any other browser loads pages as before.
- **The tab marker is an element** (`kx-tabbar__marker`, in the current tab only), so the transition can glide it to the new tab.
- **A saved cup's row is lit** while its toast shows. The redirect carries `&saved=/cups/42` beside `done`; the toast passes it on and `components.js` lights the matching row. Only cups do this, as approved; `app.js` drops the key from the address with `done`.
- **Other takes a name.** New nullable columns `coffees.process_other`, `cups.drink_other`, `cups.milk_other`, `recipes.drink_other` and `recipes.milk_other`, each refused by a CHECK unless its list is on `other`, so the typed name can never outlive the choice. A separate column, not `process_detail`, because details ("72-hour") belong to any process.
- **Lists follow their neighbors**: stacked among text fields, in a row among steppers. Process, Roast and Roasted for on the coffee forms now stack; Grinder, Drink and Milk on the cup and recipe forms stay in rows.
