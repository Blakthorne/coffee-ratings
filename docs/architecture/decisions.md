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

## 2026-12-11 — Feeling like an app on a phone

David asked for Dialed on his phones to feel like a native app, and chose from rendered options; the design spec records the result as version 1.3.0. Most of it is behavior, not looks. Each choice below was checked against what Safari 27 and Chrome 160 do today.

- **Back steps back.** The header's Back (the X on a form) is still a link to the page above, so it works without scripts and from a fresh start. When that page is the one before this one in the history (read from the Navigation API, which both phones' browsers have), `public/app.js` calls `history.back()` instead. Before this, Back added an entry, so the phone's own back gesture after pressing Back returned to the page just left.
- **A saved form leaves no trace.** htmx followed the server's `HX-Redirect` by assigning `location.href`, which kept the form in the history. `app.js` now follows it with `location.replace`.
- **Pages are `private, no-cache`, not `no-store`.** Both mean the server is asked every time. `no-store` also forbids the back/forward cache, and Safari obeys that strictly, so every Back was a fresh load. With `no-cache` the page just left is kept and Back shows it at once, scrolled where it was. To keep a kept page from showing old news, every form sent bumps a counter in `sessionStorage`; a page restored from the cache compares the count it was made at and reloads if anything was saved since. Signing out is a form too, so a kept page never outlives the session. The pages hold coffee notes for one person behind a VPN, which is why keeping them in the browser's memory is an acceptable trade.
- **The phone's own back gesture is not animated twice.** Nothing was needed: Safari (since 18.4) and Chrome (since 140) skip a page's view transition when they have animated the gesture themselves, and `transitions.js` already does nothing when there is no transition.
- **The header stays** with `position: sticky`, and its veil follows the scroll through a CSS scroll timeline (`animation-timeline: scroll()`), so no script watches scrolling. A browser without scroll timelines keeps the veil up always. The veil is the page's color rather than a raised one because iOS 26 and later are reported to take the color of the strip behind the clock from the top of the page, and a different color there would show a seam.
- **Sheets follow a finger** with pointer events in `components.js`. Only a sheet at the bottom edge that does not scroll is dragged, and Cancel, Esc and the dimmed page still close it, so nothing depends on the gesture. A closing sheet is marked `data-leaving`, slides away, and only then closes.
- **Touch.** Controls take `-webkit-touch-callout: none` and `user-select: none`; the root takes `touch-action: manipulation`; a form's root takes `overscroll-behavior-y: contain` so Chrome's pull-to-refresh cannot reload it; Chrome's long-press link menu is stopped with `contextmenu`, for touch only. A do-nothing `touchstart` listener is there because iOS shows `:active` only while one exists.
- **A tick under the thumb** is `navigator.vibrate(10)` on Android, inside the press that caused it. iOS has no vibration for web pages, and the trick of clicking a hidden switch from script is reported closed since iOS 26.5, so only a real switch should tick there: the switch input now carries the `switch` attribute.
- **Home-screen shortcuts** on Android (Log a cup, Add a coffee) and a fixed `id` are in the manifest.

Left out, on purpose:

- **A see-through tab bar.** The bar is captured on its own while pages move, and a backdrop blur is lost in that capture.
- **Drawing under the iPhone's clock, and a launch picture.** Both need `apple-mobile-web-app-status-bar-style` and startup images, are read only when the app is added to the home screen, and sit on WebKit bugs still open in iOS 27 (301994, 316008). To be tried with the phone in hand.
- **Prefetching on touch** (speculation rules): Chrome only until Safari 27.3, and prefetched pages can be minutes old.
- **Pull to refresh on iPhone, swipe actions on rows, tabs that remember their last page.**

To confirm on the real phones after a deploy: the strip behind the iPhone's clock matches the header, Back shows the last page at once, and switches tick.

## 2026-12-11 — A verdict for each bag

David wants the same coffee bought at different times kept apart, each time with its own rating of the coffee as a whole, and wants giving that rating to be as routine as rating a cup.

- **The verdict moves from the coffee to the bag**: `bags.verdict_rating` and `bags.verdict_notes`. Buy again stays on the coffee, asked on the same form.
- **A coffee shows its newest bag's verdict**, as David chose over an average of them. `coffees.verdict_rating` and `verdict_notes` stay, as a copy the database keeps true with three triggers, so the Coffees list, its filters, Insights and the label read what they always did. A stored copy rather than a query each time, because five places would otherwise repeat the same "newest bag with a verdict" rule.
- **Verdicts already given** were copied by the migration to the bag each was most likely given for: the one finished last, or else the newest.
- **A coffee with no bags** (one only ever had at a café) keeps a verdict of its own in the same columns; the triggers never touch a coffee none of whose bags has had one.
- **Where it is given**: the bag's page, on finishing a bag, from Home's Not rated yet (which now lists finished bags with no verdict), and on the cup form, as David chose: a stepper row, "The bag, verdict so far", saved with the cup and left alone when empty. `/coffees/:id/verdict` leads to the bag in hand.
- **A coffee's page** ends each bag's row in its verdict, gives the bag's cups and their average in the row's small line, and names the bag above each run of cups in the history when there is more than one bag. It still shows the newest verdict's note.

## 2026-12-11 — A photo, and a repeat coffee, on Add a coffee

- **Photos lead the Add a coffee form**, as David chose: the bag is in hand, and most of what the form asks is printed on it. The photo was already possible from Edit; nothing about how photos are stored changed.
- **A coffee already there becomes a new bag.** Adding a coffee with the same roaster and name used to be refused. It now adds a bag to that coffee and says so. The coffee keeps what it already says; a country, process or roaster's notes it was missing are filled in from the form, and the photo joins its photos. Where two coffees share a name and roaster and differ by harvest, the one with no harvest is taken, or else the newest. Only when no bag would be added (Want to try) is the form still refused.
