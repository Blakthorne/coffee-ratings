-- migrate:up

-- The name typed when a list is on Other: a coffee's process, and the drink and milk of a
-- cup or a recipe. It is there only while its list is on 'other', and it is never blank.
-- "is 'other'" rather than "= 'other'", so a list left empty refuses a name too (a CHECK
-- that comes out null would pass).
alter table coffees add column process_other text
  check (process_other is null or (process is 'other' and length(trim(process_other)) between 1 and 80));

alter table cups add column drink_other text
  check (drink_other is null or (drink is 'other' and length(trim(drink_other)) between 1 and 80));
alter table cups add column milk_other text
  check (milk_other is null or (milk is 'other' and length(trim(milk_other)) between 1 and 80));

alter table recipes add column drink_other text
  check (drink_other is null or (drink is 'other' and length(trim(drink_other)) between 1 and 80));
alter table recipes add column milk_other text
  check (milk_other is null or (milk is 'other' and length(trim(milk_other)) between 1 and 80));

-- migrate:down
-- Migrations are add-only; there is no way back except the snapshot taken before migrating.
