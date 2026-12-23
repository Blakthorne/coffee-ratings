import { type RawBuilder, sql } from 'kysely';
import type { Db } from '../../db/client.ts';
import { PROCESS_LABELS } from '../../domain/labels.ts';

export type CoffeeSummary = {
  id: number;
  name: string;
  roasterId: number;
  roasterName: string;
  country: string | null;
  process: string | null;
  processOther: string | null;
  form: string;
  verdictRating: number | null;
  buyAgain: string | null;
  wantToTry: number;
  avgRating: number | null;
  bestRating: number | null;
  cupCount: number;
  openBags: number;
  lastDrankOn: string | null;
};

export type CoffeeFilters = {
  q?: string | null;
  roasterId?: number | null;
  country?: string | null;
  process?: string | null;
  minRating?: number | null;
  buyAgain?: string | null;
  wantToTry?: boolean;
  open?: boolean;
};

/**
 * Coffees with their figures, the most recently drunk first. The figure a list shows is
 * the verdict, or the home-cup average until there is one.
 */
export async function listCoffees(db: Db, f: CoffeeFilters = {}): Promise<CoffeeSummary[]> {
  const where: RawBuilder<unknown>[] = [sql`1 = 1`];
  if (f.q) {
    // instr rather than LIKE: Cloudflare refuses a LIKE pattern longer than 50 bytes. Both
    // sides are lowered, so capitals do not matter.
    const has = (column: string) => sql`instr(lower(${sql.ref(column)}), lower(${f.q})) > 0`;
    where.push(sql`(${has('c.name')} or ${has('c.roasterName')}
      or ${has('c.region')} or ${has('c.producer')}
      or c.country in (select value from json_each(${JSON.stringify(countriesMatching(f.q))}))
      or c.process in (select value from json_each(${JSON.stringify(processesMatching(f.q))}))
      or ${has('c.processOther')}
      or exists (select 1 from coffee_varieties cv join varieties v on v.id = cv.variety_id
        where cv.coffee_id = c.id and ${has('v.name')}))`);
  }
  if (f.roasterId) where.push(sql`c.roaster_id = ${f.roasterId}`);
  if (f.country) where.push(sql`c.country = ${f.country}`);
  if (f.process) where.push(sql`c.process = ${f.process}`);
  if (f.buyAgain) where.push(sql`c.buy_again = ${f.buyAgain}`);
  if (f.wantToTry) where.push(sql`c.want_to_try = 1`);
  if (f.open)
    where.push(sql`exists (select 1 from bags b where b.coffee_id = c.id and b.finished_on is null)`);
  if (f.minRating) where.push(sql`coalesce(c.verdict_rating, avg_rating) >= ${f.minRating}`);
  const r = await sql<CoffeeSummary>`
    select * from (
      select c.id, c.name, c.roaster_id, r.name as roaster_name, c.country, c.process, c.process_other, c.form,
        c.verdict_rating, c.buy_again, c.want_to_try, c.region, c.producer, c.created_at,
        (select avg(u.rating) from cups u where u.coffee_id = c.id and u.kind = 'home' and u.rating is not null) as avg_rating,
        (select max(u.rating) from cups u where u.coffee_id = c.id and u.rating is not null) as best_rating,
        (select count(*) from cups u where u.coffee_id = c.id) as cup_count,
        (select count(*) from bags b where b.coffee_id = c.id and b.finished_on is null) as open_bags,
        (select max(u.drank_on) from cups u where u.coffee_id = c.id) as last_drank_on
      from coffees c join roasters r on r.id = c.roaster_id
    ) c
    where ${sql.join(where, sql` and `)}
    order by coalesce(c.last_drank_on, substr(c.created_at, 1, 10)) desc, c.name collate nocase`.execute(db);
  return r.rows;
}

/** Process codes whose label contains the search, so "natural" finds natural. */
function processesMatching(q: string): string[] {
  const needle = q.trim().toLowerCase();
  if (needle.length < 3) return [];
  return Object.entries(PROCESS_LABELS)
    .filter(([, l]) => l.toLowerCase().includes(needle))
    .map(([code]) => code);
}

/** Country codes whose English name contains the search, so "kenya" finds KE. */
function countriesMatching(q: string): string[] {
  const needle = q.trim().toLowerCase();
  if (needle.length < 3) return [];
  const names = new Intl.DisplayNames(['en-US'], { type: 'region', fallback: 'none' });
  const out: string[] = [];
  for (let a = 65; a <= 90; a += 1) {
    for (let b = 65; b <= 90; b += 1) {
      const code = String.fromCharCode(a, b);
      const name = names.of(code);
      if (name && name !== code && name.toLowerCase().includes(needle)) out.push(code);
    }
  }
  return out;
}

export async function coffeeById(db: Db, id: number) {
  return db
    .selectFrom('coffees')
    .innerJoin('roasters', 'roasters.id', 'coffees.roasterId')
    .selectAll('coffees')
    .select(['roasters.name as roasterName', 'roasters.id as roasterId'])
    .where('coffees.id', '=', id)
    .executeTakeFirst();
}

export async function coffeeFigures(db: Db, id: number) {
  const r = await sql<{ avgRating: number | null; bestRating: number | null; cupCount: number }>`
    select
      (select avg(rating) from cups where coffee_id = ${id} and kind = 'home' and rating is not null) as avg_rating,
      (select max(rating) from cups where coffee_id = ${id} and rating is not null) as best_rating,
      (select count(*) from cups where coffee_id = ${id}) as cup_count`.execute(db);
  return r.rows[0] ?? { avgRating: null, bestRating: null, cupCount: 0 };
}

export async function coffeeFlavorNames(db: Db, coffeeId: number): Promise<string[]> {
  const rows = await db
    .selectFrom('coffeeFlavors')
    .innerJoin('flavors', 'flavors.id', 'coffeeFlavors.flavorId')
    .select('flavors.name')
    .where('coffeeFlavors.coffeeId', '=', coffeeId)
    .orderBy('flavors.name')
    .execute();
  return rows.map((r) => r.name);
}

export async function coffeeVarietyNames(db: Db, coffeeId: number): Promise<string[]> {
  const rows = await db
    .selectFrom('coffeeVarieties')
    .innerJoin('varieties', 'varieties.id', 'coffeeVarieties.varietyId')
    .select('varieties.name')
    .where('coffeeVarieties.coffeeId', '=', coffeeId)
    .orderBy('varieties.name')
    .execute();
  return rows.map((r) => r.name);
}

export type BagRow = {
  id: number;
  coffeeId: number;
  roastDate: string | null;
  bestBy: string | null;
  purchasedOn: string | null;
  openedOn: string | null;
  finishedOn: string | null;
  priceCents: number | null;
  priceCurrency: string | null;
  sizeG: number | null;
  unitCount: number | null;
  boughtFrom: string | null;
  notes: string | null;
  /** The verdict on this bag as a whole, in half-points like a cup's rating. */
  verdictRating: number | null;
  verdictNotes: string | null;
  cups: number;
  /** The average and the best of this bag's own rated cups, in half-points. */
  avgRating: number | null;
  bestRating: number | null;
};

/** What a bag's own cups add up to, beside the bag's columns. */
const BAG_FIGURES = sql`
  (select count(*) from cups u where u.bag_id = b.id) as cups,
  (select avg(u.rating) from cups u where u.bag_id = b.id and u.rating is not null) as avg_rating,
  (select max(u.rating) from cups u where u.bag_id = b.id and u.rating is not null) as best_rating`;

/** A coffee's bags: the open ones first, then the newest. */
export async function bagsOfCoffee(db: Db, coffeeId: number): Promise<BagRow[]> {
  const r = await sql<BagRow>`
    select b.*, ${BAG_FIGURES}
    from bags b where b.coffee_id = ${coffeeId}
    order by b.finished_on is not null, coalesce(b.opened_on, b.purchased_on, b.roast_date, substr(b.created_at, 1, 10)) desc, b.id desc`.execute(
    db,
  );
  return r.rows;
}

export async function bagById(db: Db, id: number): Promise<BagRow | undefined> {
  const r = await sql<BagRow>`select b.*, ${BAG_FIGURES} from bags b where b.id = ${id}`.execute(db);
  return r.rows[0];
}

export type BagAwaitingVerdict = { id: number; coffeeName: string; finishedOn: string };

/** Finished bags that were drunk from and never given a verdict, the latest finished first. */
export async function bagsAwaitingVerdict(db: Db, limit: number): Promise<BagAwaitingVerdict[]> {
  const r = await sql<BagAwaitingVerdict>`
    select b.id, c.name as coffee_name, b.finished_on
    from bags b join coffees c on c.id = b.coffee_id
    where b.finished_on is not null and b.verdict_rating is null
      and exists (select 1 from cups u where u.bag_id = b.id)
    order by b.finished_on desc, b.id desc
    limit ${limit}`.execute(db);
  return r.rows;
}

/** The roaster with this name (ignoring case), created if it is new. */
export async function findOrCreateRoaster(db: Db, name: string): Promise<number> {
  const found = await db.selectFrom('roasters').select('id').where('name', '=', name).executeTakeFirst();
  if (found) return found.id;
  const row = await db.insertInto('roasters').values({ name }).returning('id').executeTakeFirstOrThrow();
  return row.id;
}

/**
 * The coffee already here with this roaster and name, capitals aside: the same coffee, by
 * the rule in docs/domain.md. One with no harvest given comes first, then the newest.
 */
export async function knownCoffee(db: Db, roasterId: number, name: string) {
  return db
    .selectFrom('coffees')
    .select(['id', 'country', 'process'])
    .where('roasterId', '=', roasterId)
    .where('name', '=', name)
    .orderBy(sql`harvest is not null`)
    .orderBy('id', 'desc')
    .executeTakeFirst();
}

/** Splits "blueberry, jasmine · cocoa" into tidy names. */
export function splitList(text: string | null): string[] {
  if (!text) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of text.split(/[,;·\n]/)) {
    const name = part.trim().replace(/\s+/g, ' ');
    if (name && name.length <= 60 && !seen.has(name.toLowerCase())) {
      seen.add(name.toLowerCase());
      out.push(name);
    }
  }
  return out;
}

export async function flavorIds(db: Db, names: string[]): Promise<number[]> {
  const ids: number[] = [];
  for (const name of names) {
    const lower = name.toLowerCase();
    const found = await db.selectFrom('flavors').select('id').where('name', '=', lower).executeTakeFirst();
    if (found) ids.push(found.id);
    else {
      const row = await db
        .insertInto('flavors')
        .values({ name: lower, category: 'other' })
        .returning('id')
        .executeTakeFirstOrThrow();
      ids.push(row.id);
    }
  }
  return ids;
}

export async function varietyIds(db: Db, names: string[]): Promise<number[]> {
  const ids: number[] = [];
  for (const name of names) {
    const found = await db.selectFrom('varieties').select('id').where('name', '=', name).executeTakeFirst();
    if (found) ids.push(found.id);
    else {
      const row = await db.insertInto('varieties').values({ name }).returning('id').executeTakeFirstOrThrow();
      ids.push(row.id);
    }
  }
  return ids;
}

export async function roasterNames(db: Db): Promise<string[]> {
  const rows = await db.selectFrom('roasters').select('name').orderBy('name').execute();
  return rows.map((r) => r.name);
}

export async function varietyNames(db: Db): Promise<string[]> {
  const rows = await db.selectFrom('varieties').select('name').orderBy('name').execute();
  return rows.map((r) => r.name);
}

export async function flavorNames(db: Db): Promise<string[]> {
  const rows = await db
    .selectFrom('flavors')
    .select('name')
    .where('isHidden', '=', 0)
    .orderBy('name')
    .execute();
  return rows.map((r) => r.name);
}
