import type { Db } from '../../db/client.ts';

export async function anyBrewers(db: Db): Promise<boolean> {
  return !!(await db.selectFrom('brewers').select('id').limit(1).executeTakeFirst());
}
