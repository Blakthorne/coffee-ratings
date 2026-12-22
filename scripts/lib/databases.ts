// The two kinds of database Dialed has, for the scripts and tests that run in Node:
// where their migrations are, and how to make one in SQLite here.
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import Database from 'better-sqlite3';
import { type Migration, type MigrationTarget, migrate, parseMigrations } from '../../src/db/migrate.ts';

export const ROOT = resolve(import.meta.dirname, '../..');

export const DATABASES = {
  diary: { migrations: resolve(ROOT, 'db/migrations'), types: resolve(ROOT, 'src/db/schema.ts') },
  accounts: { migrations: resolve(ROOT, 'db/accounts'), types: resolve(ROOT, 'src/db/accounts-schema.ts') },
};
export type DatabaseKind = keyof typeof DATABASES;

export function readMigrations(kind: DatabaseKind): Migration[] {
  const dir = DATABASES[kind].migrations;
  return parseMigrations(
    Object.fromEntries(readdirSync(dir).map((f) => [f, readFileSync(join(dir, f), 'utf8')])),
  );
}

export type Sqlite = Database.Database;

export function sqliteTarget(sqlite: Sqlite): MigrationTarget {
  return {
    exec: (sql) => void sqlite.exec(sql),
    rows: (sql) => sqlite.prepare(sql).all() as Record<string, unknown>[],
    atomically: (work) => sqlite.transaction(work)(),
  };
}

/** A new, up-to-date database, in memory unless a path is given. */
export function freshSqlite(kind: DatabaseKind, path = ':memory:'): Sqlite {
  const sqlite = new Database(path);
  // On in every Durable Object; off here unless asked for.
  sqlite.pragma('foreign_keys = ON');
  migrate(sqliteTarget(sqlite), readMigrations(kind));
  return sqlite;
}
