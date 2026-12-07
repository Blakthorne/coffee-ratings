-- migrate:up

-- ---------------------------------------------------------------- system
create table settings (
  id integer not null primary key check (id = 1),
  temperature_unit text not null default 'C' check (temperature_unit in ('C', 'F')),
  currency text not null default 'USD' check (length(currency) = 3 and currency = upper(currency)),
  time_zone text not null default 'UTC' check (length(time_zone) between 1 and 64),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
) strict;
insert into settings (id) values (1);

-- The password hash lives apart from settings so that no page query can sweep it up.
create table credentials (
  id integer not null primary key check (id = 1),
  password_hash text not null check (password_hash like '$argon2id$%'),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
) strict;

-- A session is stored as the SHA-256 of its token, never the token itself.
create table sessions (
  token_hash text not null primary key
    check (length(token_hash) = 64 and token_hash not glob '*[^0-9a-f]*'),
  label text,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  last_seen_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  expires_at text not null check (expires_at is strftime('%Y-%m-%dT%H:%M:%fZ', expires_at))
) strict, without rowid;
create index sessions_expires_at on sessions (expires_at);

-- ---------------------------------------------------------------- lookups
-- Extended by insert, never by a table rebuild.
create table brew_families (code text not null primary key) strict, without rowid;
insert into brew_families (code) values ('pour_over'), ('immersion'), ('espresso'), ('capsule'), ('other');

create table processes (code text not null primary key) strict, without rowid;
insert into processes (code) values
  ('washed'), ('natural'), ('honey'), ('wet_hulled'), ('anaerobic'), ('carbonic'), ('co_ferment'), ('other');

create table drinks (code text not null primary key) strict, without rowid;
insert into drinks (code) values
  ('filter'), ('espresso'), ('americano'), ('macchiato'), ('cortado'), ('flat_white'),
  ('cappuccino'), ('latte'), ('mocha'), ('cold_brew'), ('other');

create table milks (code text not null primary key) strict, without rowid;
insert into milks (code) values ('whole'), ('low_fat'), ('oat'), ('almond'), ('soy'), ('other');

-- ---------------------------------------------------------------- catalog
create table roasters (
  id integer not null primary key,
  name text not null collate nocase unique check (length(trim(name)) between 1 and 120),
  city text,
  country text check (country is null or (length(country) = 2 and country = upper(country))),
  website text,
  notes text,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
) strict;

create table coffees (
  id integer not null primary key,
  roaster_id integer not null references roasters (id) on delete restrict,
  name text not null collate nocase check (length(trim(name)) between 1 and 160),
  form text not null default 'beans' check (form in ('beans', 'capsule', 'other')),
  roast_level text check (roast_level in ('light', 'medium_light', 'medium', 'medium_dark', 'dark')),
  roast_for text check (roast_for in ('filter', 'espresso', 'omni')),
  caffeine text not null default 'regular' check (caffeine in ('regular', 'decaf', 'half')),
  is_blend integer not null default 0 check (is_blend in (0, 1)),
  blend_notes text,
  country text check (country is null or (length(country) = 2 and country = upper(country))),
  region text,
  producer text,
  process text references processes (code) on delete restrict,
  process_detail text,
  altitude_min_m integer check (altitude_min_m between 0 and 4000),
  altitude_max_m integer check (altitude_max_m between 0 and 4000),
  harvest text,
  source_url text,
  want_to_try integer not null default 0 check (want_to_try in (0, 1)),
  verdict_rating integer check (verdict_rating between 2 and 20),
  buy_again text check (buy_again in ('yes', 'maybe', 'no')),
  verdict_notes text,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  check (altitude_min_m is null or altitude_max_m is null or altitude_min_m <= altitude_max_m)
) strict;
create unique index coffees_identity on coffees (roaster_id, name, coalesce(harvest, ''));
create index coffees_country on coffees (country);
create index coffees_process on coffees (process);

create table varieties (
  id integer not null primary key,
  name text not null collate nocase unique check (length(trim(name)) between 1 and 80),
  is_seed integer not null default 0 check (is_seed in (0, 1))
) strict;

create table coffee_varieties (
  coffee_id integer not null references coffees (id) on delete cascade,
  variety_id integer not null references varieties (id) on delete restrict,
  primary key (coffee_id, variety_id)
) strict, without rowid;
create index coffee_varieties_variety on coffee_varieties (variety_id);

create table flavors (
  id integer not null primary key,
  name text not null collate nocase unique check (length(trim(name)) between 1 and 60),
  category text not null check (category in
    ('fruit', 'floral', 'sweet', 'nutty_cocoa', 'spice', 'roast', 'vegetal', 'fermented', 'other')),
  is_seed integer not null default 0 check (is_seed in (0, 1)),
  is_hidden integer not null default 0 check (is_hidden in (0, 1))
) strict;

-- The roaster's printed notes for a coffee.
create table coffee_flavors (
  coffee_id integer not null references coffees (id) on delete cascade,
  flavor_id integer not null references flavors (id) on delete restrict,
  primary key (coffee_id, flavor_id)
) strict, without rowid;
create index coffee_flavors_flavor on coffee_flavors (flavor_id);

-- A bag is active until it has a finished date.
create table bags (
  id integer not null primary key,
  coffee_id integer not null references coffees (id) on delete cascade,
  roast_date text check (roast_date is null or roast_date is date(roast_date)),
  best_by text check (best_by is null or best_by is date(best_by)),
  purchased_on text check (purchased_on is null or purchased_on is date(purchased_on)),
  opened_on text check (opened_on is null or opened_on is date(opened_on)),
  finished_on text check (finished_on is null or finished_on is date(finished_on)),
  price_cents integer check (price_cents >= 0),
  price_currency text check (price_currency is null or (length(price_currency) = 3 and price_currency = upper(price_currency))),
  size_g integer check (size_g > 0),
  unit_count integer check (unit_count > 0),
  bought_from text,
  notes text,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  unique (id, coffee_id),
  check ((price_cents is null) = (price_currency is null)),
  check (size_g is null or unit_count is null)
) strict;
create index bags_coffee on bags (coffee_id);
create index bags_active on bags (coffee_id) where finished_on is null;

-- ---------------------------------------------------------------- gear, places, recipes
create table brewers (
  id integer not null primary key,
  name text not null collate nocase unique check (length(trim(name)) between 1 and 80),
  family text not null references brew_families (code) on delete restrict,
  is_active integer not null default 1 check (is_active in (0, 1)),
  notes text,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  unique (id, family)
) strict;

-- A grinder's notation: a plain number with a step (grind_step_milli 500 = steps of 0.5),
-- or dotted places with the size of each place after the first (grind_bases '10,10').
create table grinders (
  id integer not null primary key,
  name text not null collate nocase unique check (length(trim(name)) between 1 and 80),
  grind_kind text not null check (grind_kind in ('number', 'dotted')),
  grind_step_milli integer check (grind_step_milli > 0),
  grind_bases text check (grind_bases is null or (grind_bases <> '' and grind_bases not glob '*[^0-9,]*')),
  grind_min text,
  grind_max text,
  is_active integer not null default 1 check (is_active in (0, 1)),
  notes text,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  check ((grind_kind = 'number') = (grind_step_milli is not null)),
  check ((grind_kind = 'dotted') = (grind_bases is not null))
) strict;

create table places (
  id integer not null primary key,
  name text not null collate nocase check (length(trim(name)) between 1 and 120),
  kind text not null default 'cafe' check (kind in ('cafe', 'roastery', 'shop')),
  city text,
  region text,
  country text check (country is null or (length(country) = 2 and country = upper(country))),
  address text,
  website text,
  roaster_id integer references roasters (id) on delete set null,
  is_favorite integer not null default 0 check (is_favorite in (0, 1)),
  want_to_visit integer not null default 0 check (want_to_visit in (0, 1)),
  notes text,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
) strict;
create index places_name on places (name);
create index places_roaster on places (roaster_id);

create table recipes (
  id integer not null primary key,
  name text not null collate nocase unique check (length(trim(name)) between 1 and 80),
  family text not null references brew_families (code) on delete restrict,
  brewer_id integer references brewers (id) on delete set null,
  grinder_id integer references grinders (id) on delete set null,
  drink text references drinks (code) on delete restrict,
  milk text references milks (code) on delete restrict,
  is_iced integer not null default 0 check (is_iced in (0, 1)),
  dose_dg integer check (dose_dg between 1 and 2000),
  water_dg integer check (water_dg between 1 and 30000),
  yield_dg integer check (yield_dg between 1 and 5000),
  time_s integer check (time_s between 1 and 172800),
  temp_dc integer check (temp_dc between 0 and 1000),
  grind_text text,
  technique text,
  notes text,
  is_archived integer not null default 0 check (is_archived in (0, 1)),
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  check (family is not 'capsule' or (dose_dg is null and grinder_id is null and grind_text is null))
) strict;

-- ---------------------------------------------------------------- cups
-- One table for home and café cups. The checks below are the rules of a cup: the
-- database refuses a bad row even if a form lets one through.
create table cups (
  id integer not null primary key,
  kind text not null check (kind in ('home', 'cafe')),
  drank_on text not null check (drank_on is date(drank_on)),
  drank_time text check (drank_time is null or drank_time is strftime('%H:%M', drank_time)),
  coffee_id integer references coffees (id) on delete restrict,
  bag_id integer,
  coffee_text text,
  place_id integer references places (id) on delete restrict,
  brewer_id integer,
  family text references brew_families (code) on delete restrict,
  grinder_id integer references grinders (id) on delete restrict,
  recipe_id integer references recipes (id) on delete set null,
  drink text references drinks (code) on delete restrict,
  milk text references milks (code) on delete restrict,
  is_iced integer not null default 0 check (is_iced in (0, 1)),
  dose_dg integer check (dose_dg between 1 and 2000),
  water_dg integer check (water_dg between 1 and 30000),
  yield_dg integer check (yield_dg between 1 and 5000),
  time_s integer check (time_s between 1 and 172800),
  temp_dc integer check (temp_dc between 0 and 1000),
  grind_text text,
  grind_value integer,
  technique text,
  rating integer check (rating between 2 and 20),
  extraction text check (extraction in ('sour', 'balanced', 'bitter')),
  strength text check (strength in ('weak', 'balanced', 'strong')),
  notes text,
  next_time text check (next_time is null or length(next_time) between 1 and 200),
  price_cents integer check (price_cents >= 0),
  price_currency text check (price_currency is null or (length(price_currency) = 3 and price_currency = upper(price_currency))),
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  foreign key (bag_id, coffee_id) references bags (id, coffee_id) on delete restrict,
  foreign key (brewer_id, family) references brewers (id, family) on delete restrict,
  check ((price_cents is null) = (price_currency is null)),
  check (coffee_id is null or coffee_text is null),
  check (grind_value is null or (grind_text is not null and grinder_id is not null)),
  check (kind <> 'home' or (bag_id is not null and coffee_id is not null
    and brewer_id is not null and family is not null
    and place_id is null and coffee_text is null and price_cents is null)),
  check (kind <> 'cafe' or (place_id is not null and drink is not null and bag_id is null
    and brewer_id is null and family is null and grinder_id is null and recipe_id is null
    and dose_dg is null and water_dg is null and yield_dg is null and time_s is null
    and temp_dc is null and grind_text is null and technique is null)),
  check (family is not 'capsule' or (dose_dg is null and grinder_id is null and grind_text is null))
) strict;
create index cups_timeline on cups (drank_on desc, drank_time desc, id desc);
create index cups_coffee on cups (coffee_id, drank_on desc, id desc);
create index cups_bag_brewer on cups (bag_id, brewer_id, drank_on desc, id desc);
create index cups_brewer on cups (brewer_id, drank_on desc, id desc);
create index cups_place on cups (place_id, drank_on desc, id desc);
create index cups_grinder on cups (grinder_id, grind_value);
create index cups_recipe on cups (recipe_id);
create index cups_unrated on cups (drank_on) where rating is null;

create table cup_flavors (
  cup_id integer not null references cups (id) on delete cascade,
  flavor_id integer not null references flavors (id) on delete restrict,
  primary key (cup_id, flavor_id)
) strict, without rowid;
create index cup_flavors_flavor on cup_flavors (flavor_id);

-- A grinder's notation cannot change once cups have stored step counts in it.
create trigger grinders_format_frozen
before update of grind_kind, grind_step_milli, grind_bases on grinders
when (new.grind_kind is not old.grind_kind or new.grind_step_milli is not old.grind_step_milli
      or new.grind_bases is not old.grind_bases)
 and exists (select 1 from cups where grinder_id = old.id and grind_value is not null)
begin select raise(abort, 'grinder_format_in_use'); end;

-- ---------------------------------------------------------------- photos
-- A photo belongs to exactly one coffee, cup or place. Its file is named by its SHA-256.
create table photos (
  id integer not null primary key,
  coffee_id integer references coffees (id) on delete cascade,
  cup_id integer references cups (id) on delete cascade,
  place_id integer references places (id) on delete cascade,
  sha256 text not null check (length(sha256) = 64 and sha256 not glob '*[^0-9a-f]*'),
  width integer not null check (width > 0),
  height integer not null check (height > 0),
  bytes integer not null check (bytes > 0),
  position integer not null default 0,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  check ((coffee_id is not null) + (cup_id is not null) + (place_id is not null) = 1)
) strict;
create unique index photos_coffee on photos (coffee_id, sha256) where coffee_id is not null;
create unique index photos_cup on photos (cup_id, sha256) where cup_id is not null;
create unique index photos_place on photos (place_id, sha256) where place_id is not null;
create index photos_sha on photos (sha256);

-- ---------------------------------------------------------------- starter lists
-- Our own words, not a copy of any published flavor wheel.
insert into flavors (name, category, is_seed) values
  ('blueberry', 'fruit', 1), ('strawberry', 'fruit', 1), ('raspberry', 'fruit', 1),
  ('blackcurrant', 'fruit', 1), ('cherry', 'fruit', 1), ('red grape', 'fruit', 1),
  ('apple', 'fruit', 1), ('pear', 'fruit', 1), ('peach', 'fruit', 1), ('apricot', 'fruit', 1),
  ('plum', 'fruit', 1), ('lemon', 'fruit', 1), ('orange', 'fruit', 1), ('grapefruit', 'fruit', 1),
  ('lime', 'fruit', 1), ('mango', 'fruit', 1), ('pineapple', 'fruit', 1), ('passion fruit', 'fruit', 1),
  ('raisin', 'fruit', 1), ('date', 'fruit', 1), ('fig', 'fruit', 1),
  ('jasmine', 'floral', 1), ('rose', 'floral', 1), ('hibiscus', 'floral', 1), ('bergamot', 'floral', 1),
  ('lavender', 'floral', 1), ('orange blossom', 'floral', 1), ('chamomile', 'floral', 1),
  ('black tea', 'floral', 1),
  ('caramel', 'sweet', 1), ('honey', 'sweet', 1), ('brown sugar', 'sweet', 1), ('maple', 'sweet', 1),
  ('molasses', 'sweet', 1), ('vanilla', 'sweet', 1), ('toffee', 'sweet', 1), ('butterscotch', 'sweet', 1),
  ('chocolate', 'nutty_cocoa', 1), ('cocoa', 'nutty_cocoa', 1), ('dark chocolate', 'nutty_cocoa', 1),
  ('milk chocolate', 'nutty_cocoa', 1), ('almond', 'nutty_cocoa', 1), ('hazelnut', 'nutty_cocoa', 1),
  ('peanut', 'nutty_cocoa', 1), ('walnut', 'nutty_cocoa', 1),
  ('cinnamon', 'spice', 1), ('clove', 'spice', 1), ('cardamom', 'spice', 1), ('nutmeg', 'spice', 1),
  ('black pepper', 'spice', 1), ('ginger', 'spice', 1),
  ('toast', 'roast', 1), ('smoky', 'roast', 1), ('malt', 'roast', 1), ('tobacco', 'roast', 1),
  ('cedar', 'roast', 1),
  ('green tea', 'vegetal', 1), ('herbal', 'vegetal', 1), ('tomato', 'vegetal', 1), ('grassy', 'vegetal', 1),
  ('winey', 'fermented', 1), ('rum', 'fermented', 1), ('boozy', 'fermented', 1), ('funky', 'fermented', 1),
  ('savory', 'other', 1);

insert into varieties (name, is_seed) values
  ('Bourbon', 1), ('Red Bourbon', 1), ('Yellow Bourbon', 1), ('Pink Bourbon', 1), ('Typica', 1),
  ('Caturra', 1), ('Catuai', 1), ('Castillo', 1), ('Colombia', 1), ('Gesha', 1), ('SL28', 1),
  ('SL34', 1), ('Ruiru 11', 1), ('Batian', 1), ('Pacamara', 1), ('Pacas', 1), ('Maragogype', 1),
  ('Mundo Novo', 1), ('Heirloom', 1), ('74110', 1), ('74112', 1), ('Sidra', 1), ('Wush Wush', 1),
  ('Java', 1), ('Catimor', 1), ('Sarchimor', 1), ('Villa Sarchi', 1), ('Parainema', 1), ('Laurina', 1),
  ('Mokka', 1);

-- migrate:down
-- Migrations are add-only; there is no way back except the snapshot taken before migrating.
