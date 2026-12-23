-- migrate:up

-- A coffee this person sent to a friend, and what the friend thought of it. It was sent
-- from a coffee's page or from a café cup's. The parcel is the copy that went
-- (src/modules/friends/parcel.ts): the coffee, the café or both, a note and any photos. It
-- is kept so that trying again sends the same thing. Until arrived_at is set, the friend's
-- diary has not said it has it.
create table sent_coffees (
  id text not null primary key check (length(id) = 32 and id not glob '*[^0-9a-f]*'),
  coffee_id integer references coffees (id) on delete set null,
  cup_id integer references cups (id) on delete set null,
  from_name text not null check (length(trim(from_name)) between 1 and 40),
  to_person integer not null check (to_person > 0),
  to_name text not null check (length(trim(to_name)) between 1 and 40),
  parcel text not null check (json_valid(parcel)),
  site text not null check (site glob 'http*://*'),
  sent_at text not null check (sent_at is strftime('%Y-%m-%dT%H:%M:%fZ', sent_at)),
  arrived_at text check (arrived_at is null or arrived_at is strftime('%Y-%m-%dT%H:%M:%fZ', arrived_at)),
  reply_rating integer check (reply_rating between 2 and 20),
  reply_line text check (reply_line is null or length(trim(reply_line)) between 1 and 240),
  replied_at text check (replied_at is null or replied_at is strftime('%Y-%m-%dT%H:%M:%fZ', replied_at)),
  put_away_at text check (put_away_at is null or put_away_at is strftime('%Y-%m-%dT%H:%M:%fZ', put_away_at)),
  check (coffee_id is null or cup_id is null),
  check ((replied_at is null) = (reply_rating is null)),
  check (reply_line is null or replied_at is not null),
  check (replied_at is null or arrived_at is not null),
  check (put_away_at is null or replied_at is not null)
) strict, without rowid;
-- The same coffee, or the same cup, goes to the same friend once.
create unique index sent_coffees_once on sent_coffees (coffee_id, to_person) where coffee_id is not null;
create unique index sent_coffees_cup_once on sent_coffees (cup_id, to_person) where cup_id is not null;
create index sent_coffees_waiting on sent_coffees (sent_at) where arrived_at is null;

-- A coffee a friend sent here. It is on Home until it is answered: 'want' puts it with this
-- person's own coffees (coffee_id) and places (place_id), 'pass' puts it away and tells
-- nobody. The reply is what this person gave it, and goes back only when they send it.
create table received_coffees (
  id text not null primary key check (length(id) = 32 and id not glob '*[^0-9a-f]*'),
  from_person integer not null check (from_person > 0),
  from_name text not null check (length(trim(from_name)) between 1 and 40),
  parcel text not null check (json_valid(parcel)),
  received_at text not null check (received_at is strftime('%Y-%m-%dT%H:%M:%fZ', received_at)),
  opened_at text check (opened_at is null or opened_at is strftime('%Y-%m-%dT%H:%M:%fZ', opened_at)),
  answer text check (answer in ('want', 'pass')),
  answered_at text check (answered_at is null or answered_at is strftime('%Y-%m-%dT%H:%M:%fZ', answered_at)),
  coffee_id integer references coffees (id) on delete set null,
  place_id integer references places (id) on delete set null,
  asked_at text check (asked_at is null or asked_at is strftime('%Y-%m-%dT%H:%M:%fZ', asked_at)),
  reply_rating integer check (reply_rating between 2 and 20),
  reply_line text check (reply_line is null or length(trim(reply_line)) between 1 and 240),
  replied_at text check (replied_at is null or replied_at is strftime('%Y-%m-%dT%H:%M:%fZ', replied_at)),
  reply_arrived_at text
    check (reply_arrived_at is null or reply_arrived_at is strftime('%Y-%m-%dT%H:%M:%fZ', reply_arrived_at)),
  check ((answer is null) = (answered_at is null)),
  check (answered_at is null or opened_at is not null),
  check ((coffee_id is null and place_id is null) or answer is 'want'),
  check ((replied_at is null) = (reply_rating is null)),
  check (replied_at is null or answer is 'want'),
  check (reply_line is null or replied_at is not null),
  check (reply_arrived_at is null or replied_at is not null)
) strict, without rowid;
create index received_coffees_coffee on received_coffees (coffee_id);
create index received_coffees_place on received_coffees (place_id);
create index received_coffees_unanswered on received_coffees (received_at) where answer is null;
create index received_coffees_waiting on received_coffees (replied_at)
  where replied_at is not null and reply_arrived_at is null;

-- migrate:down
-- Migrations are add-only; there is no way back except the snapshot taken before migrating.
