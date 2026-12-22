// Applies migration files in order. The files and the bookkeeping table follow dbmate's
// format, so `pnpm db:new` can create them.

export type Migration = { version: string; name: string; up: string };

/** The few things migrating needs from a database, whichever kind it is. */
export type MigrationTarget = {
  exec(sql: string): void;
  /** Rows of a query with no parameters. */
  rows(sql: string): Record<string, unknown>[];
  /** Runs the work whole or not at all. */
  atomically(work: () => void): void;
};

/** Reads migrations from file name → file text, oldest first. Other files are ignored. */
export function parseMigrations(files: Record<string, string>): Migration[] {
  return Object.entries(files)
    .map(([path, text]) => ({ file: path.split('/').pop() ?? '', text }))
    .filter(({ file }) => /^\d{14}_[a-z0-9_]+\.sql$/.test(file))
    .sort((a, b) => a.file.localeCompare(b.file))
    .map(({ file, text }) => ({
      version: file.slice(0, 14),
      name: file,
      up: /--\s*migrate:up\s*\n([\s\S]*?)(?:--\s*migrate:down|$)/.exec(text)?.[1] ?? '',
    }));
}

export function appliedVersions(target: MigrationTarget): Set<string> {
  target.exec('create table if not exists "schema_migrations" (version text primary key)');
  return new Set(target.rows('select version from schema_migrations').map((r) => String(r.version)));
}

export class MigrationError extends Error {}

/**
 * Brings the database up to date and returns what was applied. Each migration is applied
 * whole or not at all, with every foreign key checked before it counts.
 */
export function migrate(target: MigrationTarget, migrations: Migration[]): string[] {
  const applied = appliedVersions(target);
  const pending = migrations.filter((m) => !applied.has(m.version));
  for (const m of pending) {
    target.atomically(() => {
      target.exec(m.up);
      target.exec(`insert into schema_migrations (version) values ('${m.version}')`);
      const broken = target.rows('pragma foreign_key_check').length;
      if (broken > 0) throw new MigrationError(`${m.name} left ${broken} broken references`);
    });
  }
  return pending.map((m) => m.name);
}

/** A Durable Object's own database, as something to migrate. */
export function durableTarget(storage: DurableObjectStorage): MigrationTarget {
  return {
    exec: (sql) => void storage.sql.exec(sql),
    rows: (sql) => storage.sql.exec(sql).toArray(),
    atomically: (work) => storage.transactionSync(work),
  };
}
