// One file holds a whole database: "Download everything" in Settings, each night's backup
// and a restore all use the same format, so any of them can be read back in.
import { type Clock, nowString } from '../time/time.ts';

/** The few things copying needs from a database, whichever kind it is. */
export type TableSource = { rows(sql: string): Record<string, unknown>[] };
export type TableTarget = TableSource & {
  run(sql: string, params: (string | number | null | ArrayBuffer)[]): void;
  atomically(work: () => void): void;
};

export type TableFile = {
  app: 'Dialed';
  format: 1;
  exportedAt: string;
  units?: Record<string, string>;
  tables: Record<string, Record<string, unknown>[]>;
};

/** A diary's tables, each after the ones it points at. */
export const DIARY_TABLES = [
  'settings',
  'roasters',
  'coffees',
  'varieties',
  'coffee_varieties',
  'flavors',
  'coffee_flavors',
  'bags',
  'brewers',
  'grinders',
  'places',
  'recipes',
  'cups',
  'cup_flavors',
  'photos',
  'sent_coffees',
  'received_coffees',
] as const;

/**
 * The accounts worth keeping: not sessions, codes or challenges, which a restore resets, and
 * not passwords, so that no copy of a backup is ever something to guess at.
 */
export const ACCOUNT_TABLES = ['people', 'passkeys'] as const;

const UNITS = {
  rating: 'whole half-points: 2 is 1.0, 20 is 10.0',
  verdict_rating:
    "on bags, that bag's verdict; on coffees, a copy of its newest bag's (its own when it has no bags)",
  '*_dg': 'tenths of a gram',
  '*_dc': 'tenths of a degree Celsius',
  '*_s': 'seconds',
  '*_cents': 'cents of the currency beside it',
  dates: 'local dates and times where the cup was drunk; instants in UTC',
  photos: 'files are named <sha256>.jpg; they are not inside this file',
};

// Bytes (a passkey's public key) travel as { base64: … }, which no text column can be.
const packed = (v: unknown): unknown =>
  v instanceof ArrayBuffer || v instanceof Uint8Array
    ? { base64: Buffer.from(v as Uint8Array).toString('base64') }
    : v;
const unpacked = (v: unknown): string | number | null | ArrayBuffer => {
  if (v !== null && typeof v === 'object' && 'base64' in v) {
    return new Uint8Array(Buffer.from(String(v.base64), 'base64')).buffer;
  }
  return v as string | number | null;
};

/**
 * Everything in these tables. One that is not there yet is left out: the copy put aside
 * before a migration is made while the tables that migration adds do not exist.
 */
export function dumpTables(source: TableSource, tables: readonly string[], clock: Clock): TableFile {
  const here = new Set(source.rows("select name from sqlite_master where type = 'table'").map((r) => r.name));
  const data: TableFile['tables'] = {};
  for (const t of tables) {
    if (!here.has(t)) continue;
    data[t] = source
      .rows(`select * from "${t}"`)
      .map((row) => Object.fromEntries(Object.entries(row).map(([k, v]) => [k, packed(v)])));
  }
  return { app: 'Dialed', format: 1, exportedAt: nowString(clock), units: UNITS, tables: data };
}

export class RestoreError extends Error {}

/**
 * Makes these tables hold exactly what the file holds, or changes nothing. A file from an
 * older version may lack newer columns, which then take their defaults; one with a column
 * this version does not know is refused rather than quietly thinned.
 */
export function loadTables(target: TableTarget, tables: readonly string[], file: TableFile): void {
  if (file?.app !== 'Dialed' || file.format !== 1 || !file.tables) {
    throw new RestoreError('That is not a Dialed backup.');
  }
  target.atomically(() => {
    for (const t of [...tables].reverse()) target.run(`delete from "${t}"`, []);
    for (const t of tables) {
      const known = new Set(target.rows(`pragma table_info("${t}")`).map((c) => String(c.name)));
      const rows = file.tables[t] ?? [];
      for (const row of rows) {
        const columns = Object.keys(row);
        const unknown = columns.find((c) => !known.has(c));
        if (unknown) throw new RestoreError(`${t}.${unknown} is not known to this version of Dialed.`);
        target.run(
          `insert into "${t}" (${columns.map((c) => `"${c}"`).join(', ')}) values (${columns.map(() => '?').join(', ')})`,
          columns.map((c) => unpacked(row[c])),
        );
      }
      const [count] = target.rows(`select count(*) as n from "${t}"`);
      if (Number(count?.n) !== rows.length) throw new RestoreError(`${t} did not come back whole.`);
    }
  });
}

/** A Durable Object's own database, as somewhere to copy from and to. */
export function durableTables(storage: DurableObjectStorage): TableTarget {
  return {
    rows: (sql) => storage.sql.exec(sql).toArray(),
    run: (sql, params) => void storage.sql.exec(sql, ...params),
    atomically: (work) => storage.transactionSync(work),
  };
}
