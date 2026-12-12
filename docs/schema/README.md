# Schema

One SQLite file. The migrations in `db/migrations/` are the source of truth; `src/db/schema.ts` is generated from them (`pnpm codegen`), and `pnpm check` fails if it is stale.

## Tables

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
| `settings`, `credentials`, `sessions`           | units, currency, time zone; the password hash; sign-in sessions                                                                                                                                            |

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
- Foreign keys, WAL and the busy timeout are set per connection in `src/db/client.ts`, never in a migration. After every migration, `pragma foreign_key_check` must be empty.
- Migrations are add-only. A statement that loses data needs `-- destructive-ok: <reason>` and David's approval.
- `date()` in SQLite normalizes instead of rejecting (`2026-02-30` becomes `2026-03-02`), hence the `x is date(x)` checks.
- No SQL views: aggregates live in typed query functions.
- `collate nocase` folds ASCII only, so "Café" and "café" are different names.

## Migrations

| Version                       | What it does                                                                                                                |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `20261206000000_initial`      | The whole schema from the plan, the lookups, and the starter flavor and variety lists                                       |
| `20261208014636_other_names`  | The name typed when a coffee's process, or a cup's or recipe's drink or milk, is Other                                      |
| `20261212014359_bag_verdicts` | A verdict on each bag; existing coffee verdicts move to the bag they were given for; triggers copy the newest to the coffee |
