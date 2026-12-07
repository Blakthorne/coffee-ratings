import Database from 'better-sqlite3';
import { CamelCasePlugin, Kysely, SqliteDialect } from 'kysely';
import type { DB } from './schema.ts';

export type Db = Kysely<DB>;
export type Sqlite = Database.Database;

// One process, one connection. The settings below are per connection, so they live here
// and never in a migration: foreign keys are off in SQLite unless every connection says so.
export function applyPragmas(sqlite: Sqlite, opts: { memory?: boolean } = {}): void {
  if (!opts.memory) sqlite.pragma('journal_mode = WAL');
  sqlite.pragma('synchronous = FULL');
  sqlite.pragma('busy_timeout = 5000');
  sqlite.pragma('foreign_keys = ON');
}

export function openSqlite(path: string): Sqlite {
  const sqlite = new Database(path);
  applyPragmas(sqlite, { memory: path === ':memory:' });
  return sqlite;
}

/** Wraps an open connection in Kysely. Column names are snake_case in SQL, camelCase in code. */
export function kyselyFor(sqlite: Sqlite): Db {
  return new Kysely<DB>({
    dialect: new SqliteDialect({ database: sqlite }),
    plugins: [new CamelCasePlugin()],
  });
}
