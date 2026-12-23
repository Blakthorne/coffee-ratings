-- migrate:up

-- What friends call this person. It is theirs to give: two friends find each other only
-- once both have one (the owner and each friend always can). No two people share a name,
-- so a coffee cannot go to the wrong one. Someone let go gives theirs up.
alter table people add column name text collate nocase
  check (name is null or (length(name) between 1 and 40 and name = trim(name)));
create unique index people_name on people (name) where name is not null;

-- migrate:down
-- Migrations are add-only.
