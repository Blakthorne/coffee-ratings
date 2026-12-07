import { sql } from 'kysely';
import type { Db } from '../../db/client.ts';

export type CupListItem = {
  id: number;
  kind: 'home' | 'cafe';
  drankOn: string;
  drankTime: string | null;
  rating: number | null;
  drink: string | null;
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
  u.id, u.kind, u.drank_on, u.drank_time, u.rating, u.drink, u.dose_dg, u.water_dg, u.yield_dg, u.family,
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

export async function counts(db: Db): Promise<{ brewers: number; coffees: number; cups: number }> {
  const r = await sql<{ brewers: number; coffees: number; cups: number }>`
    select (select count(*) from brewers) as brewers,
           (select count(*) from coffees) as coffees,
           (select count(*) from cups) as cups`.execute(db);
  return r.rows[0] ?? { brewers: 0, coffees: 0, cups: 0 };
}
