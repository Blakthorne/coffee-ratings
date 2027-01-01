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

## 2026-12-21 — Dialed moves to Cloudflare Workers

David wants a few friends to use Dialed over the open internet, at next to no cost, and chose to rewrite it for Cloudflare Workers over putting a tunnel in front of the home server or renting one.

- **One Durable Object per person, with its own SQLite database.** The whole diary schema, its checks and its triggers moved over unchanged, and so did nearly every query, because the database is still SQLite and still private to one app. With one shared database (D1) every table would have needed an owner and every query a filter, and one forgotten filter would show someone else's coffee. Here there is nothing to forget.
- **Accounts are one more Durable Object**, not D1: one kind of storage, one kind of migration, applied by the app itself as before.
- **Friends keep diaries of their own** and see nothing of each other's, as David confirmed.
- **It shares an account that already pays for the Workers Paid plan** ($5 a month, for another site), so Dialed adds nothing to the bill. That plan charges for use past what it includes (10 million requests a month, a million to Durable Objects), which a handful of people cannot approach. David's rule against usage-billed services stands; this is the one place it leans on being far below a limit rather than on a hard stop. Photos are capped at 1 GB a person because R2 is free to 10 GB. Dialed is kept small enough for the free plan, should it ever need an account of its own.
- **Vite is back**, against the decision of 2026-12-06, because there is now something to bundle and Cloudflare's tools build with it. The client is still served as it is.
- **Images are re-encoded by Cloudflare Images** instead of sharp, which cannot run on Workers. It may keep some tags or return a file untouched, so Dialed strips a photo's metadata itself as well (`src/photos/jpeg.ts`).
- **Tests run in two places.** Pages and forms are tested in Node, where the suite takes a second; the Worker, its objects and its bindings on Cloudflare's own runtime. The browser tests run against the built Worker.
- **The old server's `credentials` and `sessions` tables stay in a diary, empty.** Dropping a table needs David's approval, and nothing reads them.

Search uses `instr` instead of `LIKE`: Cloudflare refuses a `LIKE` pattern over 50 bytes, so a long search would have broken the Coffees page.

## 2026-12-21 — Signing in with a code or a passkey

David ruled out Cloudflare Access and Google. There is no password any more.

- **By invitation.** The owner invites an address under Settings › Who can sign in, and Dialed emails it a link that lets its person in: once, within a week. The link only opens a page with a button, because mail programs open links by themselves to check them. After that, being on the list is what counts. The owner's own address comes from a secret on the Worker. Someone removed is signed out everywhere at once; their diary is kept, and is theirs again if they come back.
- **Dialed never says whether an address is on the list.** Someone who is not sees the same pages and gets no email. This also means a code that could not be sent is only in the log.
- **A code, not a sign-in link.** Both prove the same thing, that you can read your email. A link opens in the browser, while Dialed on an iPhone's home screen keeps a sign-in of its own, so a link would sign in the wrong one. A code can be typed anywhere, and phones offer to fill it in.
- **A code** is six digits, for ten minutes, once, five tries at most, and works only in the browser that asked for it. A person can be sent five in a quarter of an hour and twenty a day. A stranger who knows a friend's address can use those up, and that friend then needs a passkey or some patience; the alternative is letting a stranger fill their inbox.
- **A passkey** has to be opened by its person (face, fingerprint or screen lock), since it stands in for both the address and the code. It is offered once after signing in with a code. The library is SimpleWebAuthn.
- **Codes are sent by Cloudflare's own email service**, included in the plan the account is on. A separate sender (Resend) was built first and dropped: it meant another company, another key to keep, and no gain.

## 2026-12-21 — A subdomain of a domain it shares

Dialed gets a subdomain of a domain that is already on Cloudflare and has another site on it. David ruled out moving the DNS of the domain it was on, which production services depend on.

- **Cookies are named with `__Host-`** on https, so a browser takes them only from Dialed's own address and another site on the domain cannot plant one. Forms were already checked against the exact address they came from, not the domain.
- **The limit on sign-in attempts is in the app** (30 forms a minute from one address), not a rule on the domain, so nothing about the other site changes.
- **Email comes from Dialed's own subdomain**, set up apart from the other site's.
- **Logs leave out the query of every address.** It can hold an invitation, or what someone searched for.

## 2026-12-21 — Putting Dialed on a friend's home screen

David wants to text a friend one link and have the phone offer the rest. No link can install an app by itself, so signing in gained a step that asks. David chose its look from rendered options, and with it two icons and a blank label above a list of steps.

- **An iPhone gets it before signing in.** The app on the home screen keeps its own sign-in, so signing in first would mean doing it twice. No page can ask an iPhone to install anything, so it is steps, in the words of Apple's own guide for iOS 27.
- **Android gets it last**, after the passkey, because Chrome and the installed app share one sign-in. By then Chrome is usually ready to ask: it wants a tap and 30 seconds on the site first. The button opens Chrome's own question; if Chrome is not ready within a second and a half, or the answer is no, the steps for its menu show instead.
- **Only Chrome itself on Android.** Samsung Internet, Edge and the rest keep these things in menus of their own, which the steps would describe wrongly. They go straight in.
- **Which phone it is comes from the User-Agent**, on the server, so the right page arrives whole. A wrong guess costs one press: every step has a way past it.
- **Dialed opened from the home screen never shows it.** There an iPhone leaves Safari out of its User-Agent, and `home-screen.js` checks again before the page shows.
- **A cookie remembers it**, so it is offered once on each phone. On an iPhone only passing on it counts, so someone who opens the link twice still finds the steps.
- **An invitation opened on an iPhone leads to the step first**, and "Sign in here instead" leads back to the invitation. Someone who follows the steps signs in with a code, and the invitation is left unused.

## 2026-12-21 — Cloudflare deploys from a branch, and the old server is retired

- **No Cloudflare key on GitHub.** GitHub cannot sign in to Cloudflare without a stored key, and this repo is public. So Cloudflare pulls instead: it watches a branch named `live`, and approving a deploy moves that branch to the approved commit. David's approval in GitHub stays the one gate. Builds of any other branch are off, so nobody's pull request runs with Cloudflare's key.
- **The old home server is off.** Its database and every backup of it were empty, so there was nothing to bring over but the units. `infra/` is gone from the repo and remains in git at `cd8b852`. `scripts/ca/` stays: another service at home still uses certificates made with it.

## 2026-12-21 — For friends with little gear

David is about to invite friends who have a drip machine or nothing, and buy ordinary coffee. He wanted room for them without making the app less for himself.

- **No beginner version.** It would ask people to call themselves beginners, be a second app to keep, and leave someone stuck the day they buy a grinder. Dialed already asked only what a brewer's family can answer; this takes that further. What a person owns decides the form, and nobody is asked how much they know.
- **Home starts with a cup, not with gear.** The first steps needed a brewer, a coffee and a cup before they went away, so someone who only logged cafés never saw a single cup on Home. Now the first cup of any kind ends the welcome. David chose the blank label over two rows.
- **A drip machine is a family** with dose, water, milk and ice. It had to be "Something else", which has every row there is.
- **Weights and times is one switch**, chosen over not filling in starting numbers, which would have left rows of blanks. Off, no number is shown or saved: the form used to fill in 15 g and 250 g, and someone with no scale saved them as if they were measured.
- **On for every diary from before it, off for new ones.** The column defaults to on, so a diary already here and a backup from before the switch both keep every row. A new diary turns it off as it is made.
- **The switch hides rows; it never decides what is saved.** A form sent with a number keeps it, whatever the switch says by then.
- **A first brewer leads on to the cup.** It used to end on Gear, and whoever came to log a cup had to find the way back.

Left for when a friend has used it: Insights by drink and by place, and gentler words around extraction, strength and the bag's verdict.

## 2026-12-21 — A change is checked once

Every merge ran the whole gate a second time on `main`, on the same code its pull request had just passed, and the deploy waited for it. David does not want that. Now `check.yml` first asks GitHub whether merging changed anything: if `main` had nothing the branch lacked and the branch's last commit passed, the second run is skipped and the deploy can start. When it cannot tell, it runs everything, so the shortcut can only cost time, never let unchecked code through. A squashed or rebased merge has no branch to compare with, so it always gets the full run.

The same evening a deploy started by hand sat queued with nothing to approve, and the automatic one waited behind it until the first was cancelled. A newer deploy now replaces an older one that is still waiting, so a merge that was never put live cannot hold up the next release.

## 2026-12-22 — Passwords are back, beside codes and passkeys

David asked for a robust way to sign in with an email address and a password. This changes the decision of the day before, which had none. He chose from rendered screens to keep all three ways in, and a minimum of 8 characters.

- **A code and a passkey stay**, because each gets someone in when their password cannot: when it is forgotten, or when a stranger's guesses have made it wait. So a forgotten password needs no page of its own. A code lets its person in and offers them a new password.
- **Nobody has to have a password.** David does not want his friends made to choose one. An invitation is one press, as it was, and then offers a password with Not now beside it. Whoever passes on it is not asked again, on any device, and goes on with codes; it is always there under Settings. Someone who has a password is offered a new one after a code, because having forgotten it is the likeliest reason they needed one.
- **At least 8 characters, any characters.** The US standard (NIST SP 800-63B-4) asks for 15 where a password alone lets someone in. David chose 8 as easier on his friends, so the two rules below carry more of the weight. No symbols or capitals are demanded and none ever runs out, as the same standard advises.
- **A password known from a leak is refused.** Have I Been Pwned is asked, which is free, needs no key and has no bill to run up. It is sent the first five characters of the password's SHA-1, never the password. When it cannot be reached the password is let through, since another site being down must not keep anyone out.
- **Five misses in a row, and then every try waits**: a minute, two, four, eight, then a quarter of an hour. After a hundred the password is no use until a new one is chosen, or a month has passed since the last of them. The count belongs to the address and is kept in the database. A stranger can make a friend's password wait, and that friend then uses a code or a passkey; signing in that way leaves the count alone, so the guesser gains nothing from it.
- **An address that is not on the list is treated no differently**: the same words, the same waits and the same work, so neither the page nor its speed tells who is on it. The address is counted under its SHA-256, since strangers' addresses are typed there too.
- **scrypt, not argon2id**, which Cloudflare's runtime does not have. OWASP lists five settings of equal strength; this uses the one that takes 16 MB (N=2^14, r=8, p=5), because a Worker has 128 MB for everything it is doing.
- **A new password ends everything else**: every other session, and any code or invitation still unused. An email says so, in case it was not them.
- **The old password is asked for before a new one**, unless the person came in by a code, a passkey or an invitation in the last quarter of an hour. That is how a forgotten one is replaced. It keeps someone who picks up a signed-in phone from changing the password there, but not from adding a passkey. David was asked whether that should take the password first, and chose to leave it as it is.
- **Passwords are in no backup.** After a restore everyone signs in with a code and chooses again, which is a small price for having no copy anywhere to guess at.
- **An invitation comes before the home screen step on an iPhone**, where the step used to come first, so that whoever chooses a password has it to sign in with once Dialed is opened from there. The step says which it will be, the password or a code. The passkey offer no longer follows an invitation: it is about skipping the code, and they have not needed one yet.
- **The accounts database is copied aside before a migration**, as a diary always was. This is the first migration it has had since it went live.

## 2026-12-22 — Friends can send each other a coffee

David wants people on Dialed to be able to share with each other. It will not be used often, and when it is it should be friendly, dependable, easy to find and fun. This changes the decision of the day before that friends see nothing of each other's diaries: they still cannot look into one, but a person can send a friend a copy of one thing in theirs. David chose it from a mockup, with the label that turns over in place of a plain row, and asked for photos and cafés to be part of it.

- **One coffee to one friend, not a feed.** A shared page would be quiet with a handful of people, and everyone would have to decide what shows. What people say they want from a friend's tip is who it is from and why it was picked for them, so the note comes first and the coffee is on the other side.
- **A copy, not a window.** What goes is what the send page shows: the coffee, or the café, the figure, the note and the photos. Not the notes a person keeps for themselves, nor prices, nor cups. Changing or deleting the original later changes nothing for the friend.
- **A café goes with the cup had there.** A café cup sends the place, the drink and its rating, and its coffee when it is one of theirs. A coffee that never came home says where it was had. Want to try and Want to visit were already there for them to land on.
- **Photos start as the ones it has.** Any can be taken off, or one added, before it goes; six at most. They are copied into the friend's own folder and stay with the friend's note, apart from photos of their own.
- **Hearing back is asked for once**, after the friend's verdict on that coffee or a rated cup at that café. Nothing goes back unless they send it, and passing on a coffee tells nobody.
- **From one diary's database to the other's**, with no shared one. It is written down before it is sent and marked once it has arrived. Whatever did not get there goes again on the hour, and a diary keeps only the first copy of anything, so it arrives once.
- **Word of it is an email.** A notification needs Dialed on the home screen and a permission an iPhone asks for only once, which is a lot for something this occasional. The email says who and not what. The coffee is on Home whether or not the email gets through.
- **Friends find each other by a first name**, once both have given one. The owner and each friend can always reach each other. Addresses are never shown to another friend, and no two people have the same name, so a coffee cannot go to the wrong Sam.

The copy put aside before a migration used to ask for every table the new version knows. This is the first migration to add tables since there was data to keep, and that copy would have stopped a diary from opening. Tables that are not there yet are now left out of it.

Left for later, if it is missed: sending a recipe, a notification, and a picture to share outside Dialed.

## 2026-12-31 — A photo can be taken on the spot

David could only add photos he had already taken. The Add tile left it to the phone to offer its camera, and Chrome on Android no longer does: asked for pictures, it opens the photo library and nothing else. From a working mockup he chose two tiles, Take photo and Choose, over one tile that opens a menu.

- **Take photo opens the phone's own camera app**, through `capture` on a file input. A camera inside the page would need a permission of its own, which `Permissions-Policy` refuses, and would take worse pictures.
- **It must ask for pictures and nothing else.** Chrome on Android goes to the camera only when every type in `accept` is an image; otherwise it ignores `capture`.
- **A computer keeps one tile, Add.** It has no camera app to open. The style sheet decides by `pointer: coarse`, so a phone is told from a computer by its touch screen, not its name.
- **No browser test can show a camera opening.** It was tried in Chrome 133 on an emulated Android 16: press, camera, shutter, and the photo is in the form. An app that shows web pages inside itself may ignore `capture` and open the library.
