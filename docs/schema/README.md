# Schema

Two kinds of SQLite database, each inside a Durable Object: one **diary** per person (`db/migrations/`) and one for **accounts** (`db/accounts/`). The migrations are the source of truth; `src/db/schema.ts` and `src/db/accounts-schema.ts` are generated from them (`pnpm codegen`), and `pnpm check` fails if either is stale. No diary table says whose row it is: the database it is in does.

## A diary's tables

| Table                                           | Holds                                                                                                                                                                                                      |
| ----------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `roasters`                                      | name, city, country, website, notes                                                                                                                                                                        |
| `coffees`                                       | roaster, name, form, roast level and purpose, caffeine, blend, origin (country, region, producer, process, altitude, harvest), source link, want-to-try, buy again, and a copy of its newest bag's verdict |
| `varieties`, `coffee_varieties`                 | varieties as tags on a coffee                                                                                                                                                                              |
| `flavors`, `coffee_flavors`, `cup_flavors`      | one flavor vocabulary: the roaster's notes on a coffee, and what was tasted in a cup                                                                                                                       |
| `bags`                                          | a coffee's purchases: roast date or best-by, purchased / opened / finished dates, price, size or capsule count, where it was bought, and the bag's verdict (rating, notes)                                 |
| `brewers`                                       | name, brew family, active                                                                                                                                                                                  |
| `grinders`                                      | name and notation (a number with a step, or dotted places with their bases), active                                                                                                                        |
| `recipes`                                       | named starting points for a cup                                                                                                                                                                            |
| `places`                                        | cafés, roasteries and shops, with favorite and want-to-visit                                                                                                                                               |
| `cups`                                          | home and café cups in one table                                                                                                                                                                            |
| `photos`                                        | a photo of exactly one coffee, cup or place, named by its SHA-256                                                                                                                                          |
| `brew_families`, `processes`, `drinks`, `milks` | lookups, extended by insert                                                                                                                                                                                |
| `sent_coffees`                                  | what was sent to friends: from which coffee or cup, to whom, the copy that went, when it arrived, and what they thought                                                                                    |
| `received_coffees`                              | what friends sent: the copy, whether it was opened and answered, the coffee and place it became, and the reply                                                                                             |
| `settings`                                      | units, currency, time zone, weights and times. `credentials` and `sessions` are left from the single-user server and stay empty                                                                            |

## Accounts' tables

| Table                | Holds                                                                                                                                                                                              |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `people`             | who may sign in: email, what friends call them, whether they are the owner (exactly one), when they were let go, when they were offered a password. A number is never used twice: it names a diary |
| `invitations`        | the link in an invitation, hashed, good once for a week; one per person                                                                                                                            |
| `sessions`           | signed-in devices, by the SHA-256 of their token, and when a code, passkey or invitation proved who it was                                                                                         |
| `passwords`          | a password's scrypt hash, one per person at most. In no backup                                                                                                                                     |
| `password_misses`    | wrong passwords in a row for an address, hashed, on the list or not, and how long it has to wait                                                                                                   |
| `sign_in_codes`      | emailed codes, hashed, tied to the browser that asked, five tries at most                                                                                                                          |
| `passkeys`           | the public half of each passkey                                                                                                                                                                    |
| `passkey_challenges` | the questions passkeys answer, each good once for five minutes                                                                                                                                     |

## Storage conventions

| Kind              | Stored as                                                          |
| ----------------- | ------------------------------------------------------------------ |
| Instant           | `text`, `2026-12-06T20:15:00.000Z`                                 |
| Local date / time | `text`, `2026-12-06` / `15:10`, wall-clock where the cup was drunk |
| Boolean           | `integer` 0 or 1, with a CHECK                                     |
| Rating            | `integer` 2–20 (half-points)                                       |
| Mass              | `integer` tenths of a gram (`_dg`)                                 |
| Temperature       | `integer` tenths of °C (`_dc`); whole °F round-trips exactly       |
| Duration          | `integer` seconds (`_s`)                                           |
| Money             | `integer` cents, with the currency beside it                       |

No floating-point value is ever stored.

## Rules

- Every table is `STRICT`; columns are `integer`, `text` or `blob` only. `pnpm schema:lint` enforces it.
- The database enforces the rules of a cup: a home cup has a bag and a brewer; a café cup has a place and a drink and no recipe numbers; a capsule cup has no dose or grind; a cup's coffee matches its bag; its family is its brewer's. `test/db/schema.test.ts` shows each one refusing a bad row.
- A grinder's notation cannot change once cups have stored step counts in it (trigger `grinders_format_frozen`).
- A verdict belongs to a bag (`bags.verdict_rating`, `bags.verdict_notes`), on the same 2–20 scale as a rating. `coffees.verdict_rating` and `coffees.verdict_notes` hold a copy of the newest bag's verdict (newest by opened, purchased or roast date), kept true by the triggers `bags_verdict_updated`, `bags_verdict_inserted` and `bags_verdict_removed`, so lists and filters read one column. A coffee none of whose bags has ever had a verdict is left alone: one with no bags keeps a verdict of its own there.
- A name typed for Other (`coffees.process_other`; `drink_other` and `milk_other` on `cups` and `recipes`) is there only while its list is on `'other'`, and is 1 to 80 characters. Without one, the choice reads as Other.
- A coffee sent to a friend comes from a coffee or a cup, never both, and goes to the same friend once. One that arrives leads to a coffee or a place only after a yes, and a reply always has a rating. The copy itself is JSON, checked by `src/modules/friends/parcel.ts` when it is read.
- Foreign keys are always on in a Durable Object. Every migration is applied whole or not at all, and `pragma foreign_key_check` must be empty before it counts.
- Migrations are add-only. A statement that loses data needs `-- destructive-ok: <reason>` and David's approval.
- `date()` in SQLite normalizes instead of rejecting (`2026-02-30` becomes `2026-03-02`), hence the `x is date(x)` checks.
- No SQL views: aggregates live in typed query functions.
- `collate nocase` folds ASCII only, so "Café" and "café" are different names.

## Migrations

| Version                           | What it does                                                                                                                                         |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `20261206000000_initial`          | The whole schema from the plan, the lookups, and the starter flavor and variety lists                                                                |
| `20261208014636_other_names`      | The name typed when a coffee's process, or a cup's or recipe's drink or milk, is Other                                                               |
| `20261212014359_bag_verdicts`     | A verdict on each bag; existing coffee verdicts move to the bag they were given for; triggers copy the newest to the coffee                          |
| `20261222034455_drip_and_weights` | The drip machine family, and whether the cup form asks for weights and times: on for a diary already here, off for a new one (`src/db/new-diary.ts`) |
| `20261223030000_sent_coffees`     | Coffees and cafés sent to friends and received from them                                                                                             |

Accounts:

| Version                    | What it does                                                                   |
| -------------------------- | ------------------------------------------------------------------------------ |
| `20261222000000_accounts`  | Everything in accounts                                                         |
| `20261222140000_passwords` | Passwords, the misses that make one wait, and when a session proved who it was |
| `20261223030000_names`     | What friends call each person                                                  |
