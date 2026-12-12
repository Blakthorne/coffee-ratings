-- migrate:up

-- A verdict belongs to a bag: what the whole bag was worth, once enough of it has been
-- drunk to say. A coffee bought again gets one verdict per bag, each kept apart, on the
-- same half-point scale as a cup (2 to 20 half-points, shown as 1.0 to 10.0).
alter table bags add column verdict_rating integer check (verdict_rating between 2 and 20);
alter table bags add column verdict_notes text;

-- Until now a verdict was given to the coffee, usually on finishing a bag. Each one
-- moves to the bag it was most likely given for: the one finished last, or failing that
-- the newest. Nothing is taken from the coffee; see the triggers below.
update bags
set verdict_rating = (select c.verdict_rating from coffees c where c.id = bags.coffee_id),
    verdict_notes = (select c.verdict_notes from coffees c where c.id = bags.coffee_id)
where id = (
    select b.id from bags b
    where b.coffee_id = bags.coffee_id
    order by b.finished_on is null,
             coalesce(b.finished_on, b.opened_on, b.purchased_on, b.roast_date, substr(b.created_at, 1, 10)) desc,
             b.id desc
    limit 1)
  and exists (
    select 1 from coffees c
    where c.id = bags.coffee_id and (c.verdict_rating is not null or c.verdict_notes is not null));

-- A coffee shows the verdict of its newest bag that has one. coffees.verdict_rating and
-- coffees.verdict_notes hold that copy, so every list, filter and figure reads one
-- column, and these triggers keep the copy true whenever a bag's verdict is given,
-- changed or taken back, a bag's dates move, or a bag goes.
-- A coffee with no bags (one only ever had at a café) keeps a verdict of its own in the
-- same columns: nothing here touches a coffee none of whose bags has ever had a verdict.
create trigger bags_verdict_updated
after update of verdict_rating, verdict_notes, opened_on, purchased_on, roast_date on bags
when old.verdict_rating is not null
  or exists (select 1 from bags where coffee_id = new.coffee_id and verdict_rating is not null)
begin
  update coffees
  set verdict_rating = (
        select b.verdict_rating from bags b
        where b.coffee_id = new.coffee_id and b.verdict_rating is not null
        order by coalesce(b.opened_on, b.purchased_on, b.roast_date, substr(b.created_at, 1, 10)) desc, b.id desc
        limit 1),
      verdict_notes = (
        select b.verdict_notes from bags b
        where b.coffee_id = new.coffee_id and b.verdict_rating is not null
        order by coalesce(b.opened_on, b.purchased_on, b.roast_date, substr(b.created_at, 1, 10)) desc, b.id desc
        limit 1)
  where id = new.coffee_id;
end;

create trigger bags_verdict_inserted
after insert on bags
when new.verdict_rating is not null
begin
  update coffees
  set verdict_rating = (
        select b.verdict_rating from bags b
        where b.coffee_id = new.coffee_id and b.verdict_rating is not null
        order by coalesce(b.opened_on, b.purchased_on, b.roast_date, substr(b.created_at, 1, 10)) desc, b.id desc
        limit 1),
      verdict_notes = (
        select b.verdict_notes from bags b
        where b.coffee_id = new.coffee_id and b.verdict_rating is not null
        order by coalesce(b.opened_on, b.purchased_on, b.roast_date, substr(b.created_at, 1, 10)) desc, b.id desc
        limit 1)
  where id = new.coffee_id;
end;

create trigger bags_verdict_removed
after delete on bags
when old.verdict_rating is not null
begin
  update coffees
  set verdict_rating = (
        select b.verdict_rating from bags b
        where b.coffee_id = old.coffee_id and b.verdict_rating is not null
        order by coalesce(b.opened_on, b.purchased_on, b.roast_date, substr(b.created_at, 1, 10)) desc, b.id desc
        limit 1),
      verdict_notes = (
        select b.verdict_notes from bags b
        where b.coffee_id = old.coffee_id and b.verdict_rating is not null
        order by coalesce(b.opened_on, b.purchased_on, b.roast_date, substr(b.created_at, 1, 10)) desc, b.id desc
        limit 1)
  where id = old.coffee_id;
end;

-- migrate:down
-- Migrations are add-only; there is no way back except the snapshot taken before migrating.
