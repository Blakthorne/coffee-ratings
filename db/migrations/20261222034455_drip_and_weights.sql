-- migrate:up

-- A drip machine: grounds and water go in, coffee comes out. It asks the least of any brewer.
insert into brew_families (code) values ('drip');

-- Whether the cup form asks for weights, times and temperatures, for someone who has a
-- scale to answer with. On for a diary that is already here, and for one restored from a
-- backup made before this column. A new diary starts with it off (src/db/new-diary.ts).
alter table settings add column weights_and_times integer not null default 1
  check (weights_and_times in (0, 1));

-- migrate:down
-- Migrations are add-only; there is no way back except the snapshot taken before migrating.
