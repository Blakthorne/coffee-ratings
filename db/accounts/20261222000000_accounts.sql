-- migrate:up

-- Who may sign in. Being in this table is the invitation: there is no sign-up. Someone
-- let go keeps their row (removed_at), so their coffee is still theirs if they come back,
-- and their number, which names their database, is never given to anyone else.
create table people (
  id integer not null primary key autoincrement,
  email text not null collate nocase unique
    check (length(email) between 3 and 254 and email = lower(trim(email)) and email like '%_@_%'),
  is_owner integer not null default 0 check (is_owner in (0, 1)),
  time_zone text check (time_zone is null or length(time_zone) between 1 and 64),
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  last_seen_at text,
  removed_at text,
  check (is_owner = 0 or removed_at is null)
) strict;
create unique index people_one_owner on people (is_owner) where is_owner = 1;

-- A device that is signed in, stored as the SHA-256 of its token, never the token itself.
create table sessions (
  token_hash text not null primary key
    check (length(token_hash) = 64 and token_hash not glob '*[^0-9a-f]*'),
  person_id integer not null references people (id) on delete cascade,
  label text,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  last_seen_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  expires_at text not null check (expires_at is strftime('%Y-%m-%dT%H:%M:%fZ', expires_at))
) strict, without rowid;
create index sessions_person on sessions (person_id);
create index sessions_expires_at on sessions (expires_at);

-- The link in an invitation: good once, for a week. One per person, so a new one ends the
-- last. When it has run out they can still sign in with a code, being on the list.
create table invitations (
  token_hash text not null primary key
    check (length(token_hash) = 64 and token_hash not glob '*[^0-9a-f]*'),
  person_id integer not null unique references people (id) on delete cascade,
  used_at text,
  expires_at text not null check (expires_at is strftime('%Y-%m-%dT%H:%M:%fZ', expires_at))
) strict, without rowid;

-- A code sent by email. It works only in the browser that asked for it (flow_hash is the
-- SHA-256 of a cookie that browser holds), five tries at most, and once.
create table sign_in_codes (
  flow_hash text not null primary key
    check (length(flow_hash) = 64 and flow_hash not glob '*[^0-9a-f]*'),
  person_id integer not null references people (id) on delete cascade,
  code_hash text not null check (length(code_hash) = 64 and code_hash not glob '*[^0-9a-f]*'),
  tries integer not null default 0 check (tries between 0 and 5),
  used_at text,
  created_at text not null check (created_at is strftime('%Y-%m-%dT%H:%M:%fZ', created_at)),
  expires_at text not null check (expires_at is strftime('%Y-%m-%dT%H:%M:%fZ', expires_at))
) strict, without rowid;
create index sign_in_codes_person on sign_in_codes (person_id, created_at);

-- A passkey: the public half of a key that never leaves the person's own devices.
create table passkeys (
  id text not null primary key check (length(id) between 1 and 1400),
  person_id integer not null references people (id) on delete cascade,
  public_key blob not null check (length(public_key) > 0),
  counter integer not null default 0 check (counter >= 0),
  transports text,
  label text not null check (length(trim(label)) between 1 and 80),
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  last_used_at text
) strict, without rowid;
create index passkeys_person on passkeys (person_id);

-- The random question a passkey answers. Each can be answered once, for five minutes. One
-- asked while adding a passkey belongs to the person adding it.
create table passkey_challenges (
  challenge text not null primary key check (length(challenge) between 16 and 200),
  person_id integer references people (id) on delete cascade,
  expires_at text not null check (expires_at is strftime('%Y-%m-%dT%H:%M:%fZ', expires_at))
) strict, without rowid;
create index passkey_challenges_expires_at on passkey_challenges (expires_at);

-- migrate:down
-- Migrations are add-only.
