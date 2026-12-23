import { sql } from 'kysely';
import type { Db } from '../../db/client.ts';

export type CupListItem = {
  id: number;
  kind: 'home' | 'cafe';
  drankOn: string;
  drankTime: string | null;
  rating: number | null;
  drink: string | null;
  drinkOther: string | null;
  doseDg: number | null;
  waterDg: number | null;
  yieldDg: number | null;
  family: string | null;
  brewerName: string | null;
  coffeeName: string | null;
  coffeeText: string | null;
  placeName: string | null;
};

const LIST_COLUMNS = sql`
  u.id, u.kind, u.drank_on, u.drank_time, u.rating, u.drink, u.drink_other, u.dose_dg, u.water_dg, u.yield_dg, u.family,
  br.name as brewer_name, c.name as coffee_name, u.coffee_text, p.name as place_name`;

const LIST_JOINS = sql`
  from cups u
  left join brewers br on br.id = u.brewer_id
  left join coffees c on c.id = u.coffee_id
  left join places p on p.id = u.place_id`;

export async function recentCups(db: Db, limit: number): Promise<CupListItem[]> {
  const r = await sql<CupListItem>`
    select ${LIST_COLUMNS} ${LIST_JOINS}
    order by u.drank_on desc, u.drank_time desc nulls last, u.id desc
    limit ${limit}`.execute(db);
  return r.rows;
}

export async function unratedCups(db: Db, limit: number): Promise<CupListItem[]> {
  const r = await sql<CupListItem>`
    select ${LIST_COLUMNS} ${LIST_JOINS}
    where u.rating is null
    order by u.drank_on desc, u.drank_time desc nulls last, u.id desc
    limit ${limit}`.execute(db);
  return r.rows;
}

export async function cupsAtPlace(db: Db, placeId: number): Promise<CupListItem[]> {
  const r = await sql<CupListItem>`
    select ${LIST_COLUMNS} ${LIST_JOINS}
    where u.place_id = ${placeId}
    order by u.drank_on desc, u.drank_time desc nulls last, u.id desc`.execute(db);
  return r.rows;
}

// ---------- the cup form ----------
const RECIPE_COLUMNS = sql`u.dose_dg, u.water_dg, u.yield_dg, u.time_s, u.temp_dc, u.technique, u.drink, u.drink_other,
  u.milk, u.milk_other, u.is_iced, u.drank_on`;

export type RecipeRow = {
  doseDg: number | null;
  waterDg: number | null;
  yieldDg: number | null;
  timeS: number | null;
  tempDc: number | null;
  technique: string | null;
  drink: string | null;
  drinkOther: string | null;
  milk: string | null;
  milkOther: string | null;
  isIced: number;
  drankOn: string;
};

export async function lastCupOnBagBrewer(db: Db, bagId: number, brewerId: number): Promise<RecipeRow | null> {
  const r = await sql<RecipeRow>`
    select ${RECIPE_COLUMNS} from cups u where u.bag_id = ${bagId} and u.brewer_id = ${brewerId}
    order by u.drank_on desc, u.drank_time desc nulls last, u.id desc limit 1`.execute(db);
  return r.rows[0] ?? null;
}

export async function lastCupOnBrewer(db: Db, brewerId: number): Promise<RecipeRow | null> {
  const r = await sql<RecipeRow>`
    select ${RECIPE_COLUMNS} from cups u where u.brewer_id = ${brewerId}
    order by u.drank_on desc, u.drank_time desc nulls last, u.id desc limit 1`.execute(db);
  return r.rows[0] ?? null;
}

export async function lastCupOnGrinder(db: Db, grinderId: number) {
  const r = await sql<{ grindText: string | null; coffeeId: number | null; coffeeName: string | null }>`
    select u.grind_text, u.coffee_id, c.name as coffee_name from cups u left join coffees c on c.id = u.coffee_id
    where u.grinder_id = ${grinderId} and u.grind_text is not null
    order by u.drank_on desc, u.drank_time desc nulls last, u.id desc limit 1`.execute(db);
  return r.rows[0] ?? null;
}

/** The most recent cup of a bag, for its "next time" note. */
export async function lastCupOfBag(db: Db, bagId: number, exceptCupId: number | null = null) {
  const r = await sql<{
    id: number;
    nextTime: string | null;
    drankOn: string;
    brewerId: number | null;
    grinderId: number | null;
  }>`
    select u.id, u.next_time, u.drank_on, u.brewer_id, u.grinder_id from cups u
    where u.bag_id = ${bagId} and u.id is not ${exceptCupId}
    order by u.drank_on desc, u.drank_time desc nulls last, u.id desc limit 1`.execute(db);
  return r.rows[0] ?? null;
}

/** The brewer used most recently anywhere, for a bag that has none yet. */
export async function lastBrewerUsed(db: Db): Promise<number | null> {
  const r = await sql<{ brewerId: number }>`
    select u.brewer_id from cups u join brewers b on b.id = u.brewer_id
    where b.is_active = 1 order by u.drank_on desc, u.drank_time desc nulls last, u.id desc limit 1`.execute(
    db,
  );
  return r.rows[0]?.brewerId ?? null;
}

export async function lastGrinderOnBrewer(db: Db, brewerId: number): Promise<number | null> {
  const r = await sql<{ grinderId: number }>`
    select u.grinder_id from cups u join grinders g on g.id = u.grinder_id
    where u.brewer_id = ${brewerId} and g.is_active = 1
    order by u.drank_on desc, u.drank_time desc nulls last, u.id desc limit 1`.execute(db);
  return r.rows[0]?.grinderId ?? null;
}

/** Flavors to offer as chips: the roaster's notes first, then what has been tasted lately. */
export async function flavorChoices(db: Db, coffeeId: number | null, chosen: string[], limit = 12) {
  const roaster = coffeeId
    ? (
        await sql<{ name: string }>`
          select f.name from coffee_flavors cf join flavors f on f.id = cf.flavor_id
          where cf.coffee_id = ${coffeeId} order by f.name`.execute(db)
      ).rows.map((r) => r.name)
    : [];
  const recent = (
    await sql<{ name: string }>`
      select f.name, count(*) as n, max(u.drank_on) as last from cup_flavors cf
      join flavors f on f.id = cf.flavor_id join cups u on u.id = cf.cup_id
      where f.is_hidden = 0
      group by f.id order by max(u.coffee_id is ${coffeeId}) desc, n desc, last desc limit 30`.execute(db)
  ).rows.map((r) => r.name);
  const seeds = (
    await sql<{
      name: string;
    }>`select name from flavors where is_seed = 1 and is_hidden = 0 order by id limit 20`.execute(db)
  ).rows.map((r) => r.name);
  const out: string[] = [];
  for (const name of [...roaster, ...chosen, ...recent, ...seeds]) {
    if (
      !out.includes(name) &&
      (out.length < Math.max(limit, roaster.length + chosen.length) || chosen.includes(name))
    ) {
      out.push(name);
    }
  }
  return { names: out, roasterCount: roaster.length };
}

export async function cupFlavorNames(db: Db, cupId: number): Promise<string[]> {
  const r = await sql<{ name: string }>`
    select f.name from cup_flavors cf join flavors f on f.id = cf.flavor_id where cf.cup_id = ${cupId} order by f.name`.execute(
    db,
  );
  return r.rows.map((x) => x.name);
}

// ---------- a cup ----------
export type CupDetail = {
  id: number;
  kind: 'home' | 'cafe';
  drankOn: string;
  drankTime: string | null;
  coffeeId: number | null;
  coffeeName: string | null;
  coffeeText: string | null;
  roasterName: string | null;
  bagId: number | null;
  placeId: number | null;
  placeName: string | null;
  brewerId: number | null;
  brewerName: string | null;
  family: string | null;
  grinderId: number | null;
  grinderName: string | null;
  recipeId: number | null;
  recipeName: string | null;
  drink: string | null;
  drinkOther: string | null;
  milk: string | null;
  milkOther: string | null;
  isIced: number;
  doseDg: number | null;
  waterDg: number | null;
  yieldDg: number | null;
  timeS: number | null;
  tempDc: number | null;
  grindText: string | null;
  grindValue: number | null;
  technique: string | null;
  rating: number | null;
  extraction: string | null;
  strength: string | null;
  notes: string | null;
  nextTime: string | null;
  priceCents: number | null;
  priceCurrency: string | null;
};

export async function cupById(db: Db, id: number): Promise<CupDetail | undefined> {
  const r = await sql<CupDetail>`
    select u.*, c.name as coffee_name, r.name as roaster_name, p.name as place_name,
      br.name as brewer_name, g.name as grinder_name, rc.name as recipe_name
    from cups u
    left join coffees c on c.id = u.coffee_id
    left join roasters r on r.id = c.roaster_id
    left join places p on p.id = u.place_id
    left join brewers br on br.id = u.brewer_id
    left join grinders g on g.id = u.grinder_id
    left join recipes rc on rc.id = u.recipe_id
    where u.id = ${id}`.execute(db);
  return r.rows[0];
}

/** Where a coffee was last had at a café, for one that was never brought home. */
export async function cafeCupOf(db: Db, coffeeId: number): Promise<CupDetail | undefined> {
  const last = await db
    .selectFrom('cups')
    .select('id')
    .where('coffeeId', '=', coffeeId)
    .where('kind', '=', 'cafe')
    .orderBy('drankOn', 'desc')
    .orderBy('id', 'desc')
    .executeTakeFirst();
  return last && cupById(db, last.id);
}

export type HistoryCup = {
  id: number;
  bagId: number | null;
  drankOn: string;
  drankTime: string | null;
  brewerId: number;
  brewerName: string;
  family: string;
  grindText: string | null;
  doseDg: number | null;
  waterDg: number | null;
  yieldDg: number | null;
  timeS: number | null;
  drink: string | null;
  drinkOther: string | null;
  milk: string | null;
  milkOther: string | null;
  rating: number | null;
  extraction: string | null;
  nextTime: string | null;
};

/** A coffee's home cups, newest first, for its dial-in history. Café cups never appear. */
export async function homeCupsOfCoffee(db: Db, coffeeId: number): Promise<HistoryCup[]> {
  const r = await sql<HistoryCup>`
    select u.id, u.bag_id, u.drank_on, u.drank_time, u.brewer_id, br.name as brewer_name, u.family, u.grind_text,
      u.dose_dg, u.water_dg, u.yield_dg, u.time_s, u.drink, u.drink_other, u.milk, u.milk_other, u.rating,
      u.extraction, u.next_time
    from cups u join brewers br on br.id = u.brewer_id
    where u.coffee_id = ${coffeeId} and u.kind = 'home'
    order by u.drank_on desc, u.drank_time desc nulls last, u.id desc`.execute(db);
  return r.rows;
}

export async function cupsOfBag(db: Db, bagId: number): Promise<CupListItem[]> {
  const r = await sql<CupListItem>`
    select ${LIST_COLUMNS} ${LIST_JOINS}
    where u.bag_id = ${bagId}
    order by u.drank_on desc, u.drank_time desc nulls last, u.id desc`.execute(db);
  return r.rows;
}
