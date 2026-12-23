// What a diary knows about the coffees sent from it and to it.
import { sql } from 'kysely';
import type { Db, Transaction } from '../../db/client.ts';
import { showAverage, showRating } from '../../domain/rating.ts';
import { type Clock, nowString } from '../../time/time.ts';
import { flavorIds, knownCoffee, varietyIds } from '../catalog/queries.ts';
import { type CafeCopy, type CoffeeCopy, type Parcel, readParcel } from './parcel.ts';

export type Received = {
  id: string;
  fromName: string;
  parcel: Parcel;
  openedAt: string | null;
  answer: string | null;
  coffeeId: number | null;
  placeId: number | null;
  replyRating: number | null;
  replyLine: string | null;
  repliedAt: string | null;
};
export type Sent = {
  id: string;
  toName: string;
  parcel: Parcel;
  sentAt: string;
  arrivedAt: string | null;
  replyRating: number | null;
  replyLine: string | null;
};

/** A row with its parcel opened. One that cannot be read is left out, not the whole page. */
function unpack<R extends { id: string; parcel: string }>(
  rows: R[],
): (Omit<R, 'parcel'> & { parcel: Parcel })[] {
  return rows.flatMap((row) => {
    try {
      return [{ ...row, parcel: readParcel(row.parcel) }];
    } catch (err) {
      console.error(`The coffee ${row.id} could not be read:`, err);
      return [];
    }
  });
}

const receivedRows = (db: Db) =>
  db
    .selectFrom('receivedCoffees')
    .select(['id', 'fromName', 'parcel', 'openedAt', 'answer', 'coffeeId', 'placeId'])
    .select(['replyRating', 'replyLine', 'repliedAt'])
    .orderBy('receivedAt')
    .orderBy('id');
const sentRows = (db: Db) =>
  db
    .selectFrom('sentCoffees')
    .select(['id', 'toName', 'parcel', 'sentAt', 'arrivedAt', 'replyRating', 'replyLine'])
    .orderBy('sentAt')
    .orderBy('id');

/** Coffees from friends that have had no answer yet, the first to arrive first. */
export async function unanswered(db: Db): Promise<Received[]> {
  return unpack(await receivedRows(db).where('answer', 'is', null).execute());
}

export async function receivedById(db: Db, id: string): Promise<Received | null> {
  return unpack(await receivedRows(db).where('id', '=', id).execute())[0] ?? null;
}

/** What friends sent that became this coffee, or this place. */
export async function receivedAs(
  db: Db,
  what: { coffeeId: number } | { placeId: number },
): Promise<Received[]> {
  const rows =
    'coffeeId' in what
      ? receivedRows(db).where('coffeeId', '=', what.coffeeId)
      : receivedRows(db).where('placeId', '=', what.placeId);
  return unpack(await rows.execute());
}

/** Replies not put away yet, the first to come first. */
export async function repliesToSee(db: Db): Promise<Sent[]> {
  return unpack(
    await sentRows(db).where('repliedAt', 'is not', null).where('putAwayAt', 'is', null).execute(),
  );
}

/** Who this coffee, or this café cup, has been sent to. */
export async function sentFrom(db: Db, what: { coffeeId: number } | { cupId: number }): Promise<Sent[]> {
  const rows =
    'coffeeId' in what
      ? sentRows(db).where('coffeeId', '=', what.coffeeId)
      : sentRows(db).where('cupId', '=', what.cupId);
  return unpack(await rows.execute());
}

// ---------- what this person makes of it ----------

/**
 * What this person gave what a friend sent: their verdict on the coffee, or else their
 * latest rated cup at the café. Null until there is one.
 */
export async function myRating(
  db: Db,
  r: { coffeeId: number | null; placeId: number | null },
): Promise<number | null> {
  const { rows } = await sql<{ rating: number | null }>`
    select coalesce(
      (select verdict_rating from coffees where id = ${r.coffeeId}),
      (select rating from cups where kind = 'cafe' and place_id = ${r.placeId} and rating is not null
        order by drank_on desc, drank_time desc nulls last, id desc limit 1)) as rating`.execute(db);
  return rows[0]?.rating ?? null;
}

/**
 * After a verdict on a coffee, or a rated cup at a café: the friend who sent it here, if
 * they have not been told and this person has not been asked. Each is asked about once.
 */
export async function toTell(
  db: Db,
  what: { coffeeId?: number | null; placeId?: number | null },
): Promise<string | null> {
  const { rows } = await sql<{ id: string }>`
    select id from received_coffees
    where answer = 'want' and replied_at is null and asked_at is null
      and (coffee_id = ${what.coffeeId ?? null} or place_id = ${what.placeId ?? null})
    order by received_at limit 1`.execute(db);
  return rows[0]?.id ?? null;
}

export type Had = { rating: string | null };

/** Whether this person already knows the coffee a friend sent, or the café, and their figure for it. */
export async function alreadyHad(db: Db, p: Parcel): Promise<Had | null> {
  if (p.coffee) {
    const { rows } = await sql<{ verdict: number | null; average: number | null; cups: number }>`
      select c.verdict_rating as verdict,
        (select avg(rating) from cups where coffee_id = c.id and rating is not null) as average,
        (select count(*) from cups where coffee_id = c.id) as cups
      from coffees c join roasters r on r.id = c.roaster_id
      where r.name = ${p.coffee.roaster.name} and c.name = ${p.coffee.name}
      order by c.harvest is not null, c.id desc limit 1`.execute(db);
    const mine = rows[0];
    if (!mine || (mine.verdict === null && mine.cups === 0)) return null;
    if (mine.verdict !== null) return { rating: showRating(mine.verdict) };
    return { rating: mine.average === null ? null : showAverage(mine.average) };
  }
  const place = p.cafe && (await knownPlace(db, p.cafe));
  if (!place) return null;
  const { rows } = await sql<{ average: number | null; cups: number }>`
    select avg(rating) as average, count(*) as cups from cups where place_id = ${place.id}`.execute(db);
  const mine = rows[0];
  if (!mine?.cups) return null;
  return { rating: mine.average === null ? null : showAverage(mine.average) };
}

/** The place already here with this name, unless both say which city and they differ. */
async function knownPlace(db: Db, cafe: Pick<CafeCopy, 'name' | 'city'>) {
  const rows = await db
    .selectFrom('places')
    .selectAll()
    .where('name', '=', cafe.name)
    .orderBy('id')
    .execute();
  const same = (city: string | null) => city?.toLowerCase() === cafe.city?.toLowerCase();
  return rows.find((p) => same(p.city)) ?? rows.find((p) => !p.city || !cafe.city) ?? null;
}

// ---------- keeping it ----------

/** Puts the coffee with this person's own. One they have had stays exactly as it is. */
async function keepCoffeeCopy(trx: Db, copy: CoffeeCopy, now: string): Promise<number> {
  const { roaster, flavors, varieties, ...coffee } = copy;
  await trx
    .insertInto('roasters')
    .values(roaster)
    .onConflict((oc) => oc.doNothing())
    .execute();
  const { id: roasterId } = await trx
    .selectFrom('roasters')
    .select('id')
    .where('name', '=', roaster.name)
    .executeTakeFirstOrThrow();
  const known = await knownCoffee(trx, roasterId, coffee.name);
  if (known) {
    await trx
      .updateTable('coffees')
      .set({ wantToTry: 1, updatedAt: now })
      .where('id', '=', known.id)
      .where('verdictRating', 'is', null)
      .where((eb) =>
        eb.not(
          eb.exists(eb.selectFrom('cups').select('cups.id').whereRef('cups.coffeeId', '=', 'coffees.id')),
        ),
      )
      .execute();
    return known.id;
  }
  const { id } = await trx
    .insertInto('coffees')
    .values({ ...coffee, roasterId, wantToTry: 1 })
    .returning('id')
    .executeTakeFirstOrThrow();
  const flavorList = [...new Set(await flavorIds(trx, flavors))];
  if (flavorList.length) {
    await trx
      .insertInto('coffeeFlavors')
      .values(flavorList.map((flavorId) => ({ coffeeId: id, flavorId })))
      .execute();
  }
  const varietyList = [...new Set(await varietyIds(trx, varieties))];
  if (varietyList.length) {
    await trx
      .insertInto('coffeeVarieties')
      .values(varietyList.map((varietyId) => ({ coffeeId: id, varietyId })))
      .execute();
  }
  return id;
}

/** Puts the café with this person's places. One they have been to stays exactly as it is. */
async function keepCafeCopy(trx: Db, copy: CafeCopy, now: string): Promise<number> {
  const { drink: _, coffeeText: __, ...place } = copy;
  const known = await knownPlace(trx, place);
  if (!known) {
    const { id } = await trx
      .insertInto('places')
      .values({ ...place, wantToVisit: 1 })
      .returning('id')
      .executeTakeFirstOrThrow();
    return id;
  }
  const been = await trx
    .selectFrom('cups')
    .select('id')
    .where('placeId', '=', known.id)
    .limit(1)
    .executeTakeFirst();
  if (!been) {
    // Where it is gets filled in, if this person's own entry never said.
    await trx
      .updateTable('places')
      .set({
        wantToVisit: 1,
        address: known.address ?? place.address,
        city: known.city ?? place.city,
        region: known.region ?? place.region,
        country: known.country ?? place.country,
        website: known.website ?? place.website,
        updatedAt: now,
      })
      .where('id', '=', known.id)
      .execute();
  }
  return known.id;
}

/** Says yes to what a friend sent: the coffee and the café it names join this person's own. */
export async function sayYes(
  transaction: Transaction<Db>,
  r: Received,
  clock: Clock,
): Promise<{ coffeeId: number | null; placeId: number | null }> {
  const now = nowString(clock);
  return transaction(async (trx) => {
    const coffeeId = r.parcel.coffee ? await keepCoffeeCopy(trx, r.parcel.coffee, now) : null;
    const placeId = r.parcel.cafe ? await keepCafeCopy(trx, r.parcel.cafe, now) : null;
    await trx
      .updateTable('receivedCoffees')
      .set({ answer: 'want', answeredAt: now, openedAt: r.openedAt ?? now, coffeeId, placeId })
      .where('id', '=', r.id)
      .execute();
    return { coffeeId, placeId };
  });
}
