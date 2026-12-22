import { CamelCasePlugin, type Dialect, Kysely } from 'kysely';
import type { DB as AccountsTables } from './accounts-schema.ts';
import type { DB as DiaryTables } from './schema.ts';

/** One person's coffee: every table in db/migrations. */
export type Db = Kysely<DiaryTables>;
/** Who may sign in, and how: every table in db/accounts. */
export type AccountsDb = Kysely<AccountsTables>;

/**
 * Runs work that must be saved whole or not at all. A Durable Object has its own way of
 * doing this instead of BEGIN and COMMIT, so the app is handed one of these and never
 * calls db.transaction() itself.
 */
export type Transaction<D> = <T>(work: (trx: D) => Promise<T>) => Promise<T>;

/** Wraps a database in Kysely. Column names are snake_case in SQL, camelCase in code. */
export function kyselyFor<Tables>(dialect: Dialect): Kysely<Tables> {
  return new Kysely<Tables>({ dialect, plugins: [new CamelCasePlugin()] });
}
