import { sql } from 'kysely';
import type { Db } from '../../db/client.ts';

export type OpenBag = {
  bagId: number;
  coffeeId: number;
  coffeeName: string;
  roasterName: string;
  openedOn: string | null;
  purchasedOn: string | null;
  roastDate: string | null;
  cups: number;
  lastRating: number | null;
  lastDrankOn: string | null;
};

/** Bags without a finished date, the most recently used first. */
export async function openBags(db: Db): Promise<OpenBag[]> {
  const rows = await sql<OpenBag>`
    select b.id as bag_id, c.id as coffee_id, c.name as coffee_name, r.name as roaster_name,
      b.opened_on, b.purchased_on, b.roast_date,
      (select count(*) from cups u where u.bag_id = b.id) as cups,
      (select u.rating from cups u where u.bag_id = b.id
        order by u.drank_on desc, u.drank_time desc, u.id desc limit 1) as last_rating,
      (select max(u.drank_on) from cups u where u.bag_id = b.id) as last_drank_on
    from bags b
    join coffees c on c.id = b.coffee_id
    join roasters r on r.id = c.roaster_id
    where b.finished_on is null
    order by coalesce(last_drank_on, b.opened_on, b.purchased_on, substr(b.created_at, 1, 10)) desc, b.id desc
  `.execute(db);
  return rows.rows;
}

/** Whether any coffee has ever been brought home. */
export async function anyBags(db: Db): Promise<boolean> {
  return !!(await db.selectFrom('bags').select('id').limit(1).executeTakeFirst());
}
