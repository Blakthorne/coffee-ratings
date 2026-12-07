// Applies db/migrations/*.sql in order. The files and the bookkeeping table follow
// dbmate's format, so dbmate can create and inspect migrations on the same database.
import { mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { MIGRATIONS_DIR } from '../paths.ts';
import type { Sqlite } from './client.ts';

export type Migration = { version: string; name: string; up: string };

export function readMigrations(dir: string = MIGRATIONS_DIR): Migration[] {
  return readdirSync(dir)
    .filter((f) => /^\d{14}_[a-z0-9_]+\.sql$/.test(f))
    .sort()
    .map((file) => {
      const text = readFileSync(join(dir, file), 'utf8');
      const up = /--\s*migrate:up\s*\n([\s\S]*?)(?:--\s*migrate:down|$)/.exec(text)?.[1] ?? '';
      return { version: file.slice(0, 14), name: file, up };
    });
}

function ensureTable(sqlite: Sqlite): void {
  sqlite.exec('create table if not exists "schema_migrations" (version varchar(128) primary key)');
}

export function appliedVersions(sqlite: Sqlite): Set<string> {
  ensureTable(sqlite);
  const rows = sqlite.prepare('select version from schema_migrations').all() as { version: string }[];
  return new Set(rows.map((r) => r.version));
}

export function pendingMigrations(sqlite: Sqlite, dir?: string): Migration[] {
  const applied = appliedVersions(sqlite);
  return readMigrations(dir).filter((m) => !applied.has(m.version));
}

export class MigrationError extends Error {}

/**
 * Brings the database up to date. Each migration runs in its own transaction. Afterwards
 * every foreign key is checked, because a migration's own connection may not enforce them.
 */
export function migrate(sqlite: Sqlite, dir?: string): string[] {
  const pending = pendingMigrations(sqlite, dir);
  for (const m of pending) {
    sqlite.transaction(() => {
      sqlite.exec(m.up);
      sqlite.prepare('insert into schema_migrations (version) values (?)').run(m.version);
    })();
  }
  const broken = sqlite.prepare('pragma foreign_key_check').all();
  if (broken.length > 0) {
    throw new MigrationError(`foreign_key_check found ${broken.length} broken references`);
  }
  return pending.map((m) => m.name);
}

/** Copies the database aside and checks the copy, before a migration touches it. */
export async function snapshot(sqlite: Sqlite, destDir: string, stamp: string): Promise<string> {
  mkdirSync(destDir, { recursive: true });
  const dest = join(destDir, `coffee_${stamp}_pre-migrate.db`);
  await sqlite.backup(dest);
  const Database = (await import('better-sqlite3')).default;
  const copy = new Database(dest, { readonly: true });
  try {
    const result = copy.pragma('integrity_check', { simple: true });
    if (result !== 'ok') throw new MigrationError(`snapshot integrity_check said: ${String(result)}`);
  } finally {
    copy.close();
  }
  return dest;
}
