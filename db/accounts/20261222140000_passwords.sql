-- migrate:up

-- A password, kept only as a scrypt hash with the settings it was made with, so they can be
-- raised later. Left out of the backups on purpose (src/backup/tables.ts): after a restore,
-- everyone signs in with a code and chooses again.
create table passwords (
  person_id integer not null primary key references people (id) on delete cascade,
  hash text not null check (hash glob '$scrypt$ln=*,r=*,p=*$*$*' and length(hash) between 60 and 200),
  changed_at text not null check (changed_at is strftime('%Y-%m-%dT%H:%M:%fZ', changed_at))
) strict;

-- Wrong passwords in a row for an address, whether or not it is on the list: a wait that
-- only people on the list ever got would tell who they are. The address is kept as its
-- SHA-256, since strangers' addresses are typed here too.
create table password_misses (
  email_hash text not null primary key
    check (length(email_hash) = 64 and email_hash not glob '*[^0-9a-f]*'),
  misses integer not null check (misses between 1 and 100),
  last_at text not null check (last_at is strftime('%Y-%m-%dT%H:%M:%fZ', last_at)),
  wait_until text check (wait_until is null or wait_until is strftime('%Y-%m-%dT%H:%M:%fZ', wait_until))
) strict, without rowid;
create index password_misses_last_at on password_misses (last_at);

-- When this session's person proved who they are by a code, a passkey or an invitation.
-- For a short while after that they may choose a new password without the old one. Empty
-- for a session a password started.
alter table sessions add column proved_at text
  check (proved_at is null or proved_at is strftime('%Y-%m-%dT%H:%M:%fZ', proved_at));

-- When someone was first offered a password. It is an offer: whoever passes on it signs in
-- with codes for as long as they like, and is not asked again.
alter table people add column password_offered_at text
  check (password_offered_at is null
    or password_offered_at is strftime('%Y-%m-%dT%H:%M:%fZ', password_offered_at));

-- migrate:down
-- Migrations are add-only.
