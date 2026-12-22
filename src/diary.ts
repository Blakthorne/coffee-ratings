// One person's Dialed: a Durable Object with a private database that holds only their
// coffee, and the app that shows it. There is one per person, named by their number, so
// nothing in a page or a query can reach anyone else's.
import { DurableObject } from 'cloudflare:workers';
import type { AccountsApi, Who } from './accounts/types.ts';
import { createApp } from './app.ts';
import { keepBefore, keepNightly, takeRestore } from './backup/files.ts';
import { DIARY_TABLES, dumpTables, durableTables, loadTables } from './backup/tables.ts';
import { type Db, kyselyFor } from './db/client.ts';
import { durableDialect } from './db/durable.ts';
import { appliedVersions, durableTarget, migrate, parseMigrations } from './db/migrate.ts';
import { NEW_DIARY_SQL } from './db/new-diary.ts';
import { r2Photos, sweepOrphans } from './photos/store.ts';
import { systemClock as clock, nowString } from './time/time.ts';

const migrations = parseMigrations(
  import.meta.glob<string>('../db/migrations/*.sql', { query: '?raw', import: 'default', eager: true }),
);

export class Diary extends DurableObject<Env> {
  private readonly db: Db;
  private readonly app: ReturnType<typeof createApp>;
  /** The person's number, which names this object, its photos and its backups. */
  private readonly name: string;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    if (!ctx.id.name) throw new Error('A diary is opened by its person’s number.');
    this.name = ctx.id.name;
    this.db = kyselyFor(durableDialect(ctx.storage.sql)) as Db;
    const accounts: AccountsApi = ctx.exports.Accounts.getByName('accounts');
    this.app = createApp({
      db: this.db,
      transaction: (work) => ctx.storage.transaction(() => work(this.db)),
      accounts,
      photos: this.photos(),
      backups: async () => ({
        last: ctx.storage.kv.get<string>('lastBackup') ?? null,
        since: ctx.storage.kv.get<string>('since') ?? nowString(clock),
      }),
      exportAll: () => this.dump(),
      clock,
    });
    ctx.blockConcurrencyWhile(() => this.start());
  }

  private photos() {
    return r2Photos(this.env.PHOTOS, this.env.IMAGES, this.name);
  }

  /** Brings the database up to date before the first page is shown. */
  private async start(): Promise<void> {
    const { storage } = this.ctx;
    const target = durableTarget(storage);
    const applied = appliedVersions(target);
    const isNew = applied.size === 0;
    const pending = migrations.some((m) => !applied.has(m.version));
    // A copy is put aside first, so a bad migration can be undone with a restore.
    if (pending && !isNew) await keepBefore(this.env.BACKUPS, this.name, this.dump(), clock);
    for (const name of migrate(target, migrations)) console.log(`Diary ${this.name}: ${name}`);
    if (isNew) {
      storage.kv.put('since', nowString(clock));
      target.exec(NEW_DIARY_SQL);
      await this.restore();
    }
  }

  /** A page of this diary, for the person it belongs to. */
  async serve(request: Request, who: Who): Promise<Response> {
    if (String(who.personId) !== this.name) throw new Error('That is not this person’s diary.');
    return this.app.fetch(request, { who });
  }

  private dump() {
    return dumpTables(durableTables(this.ctx.storage), DIARY_TABLES, clock);
  }

  /** The night's work: a backup, then photos uploaded for a form that was never saved. */
  async nightly(day: string): Promise<void> {
    await keepNightly(this.env.BACKUPS, this.name, this.dump(), day);
    this.ctx.storage.kv.put('lastBackup', nowString(clock));
    await sweepOrphans(this.db, this.photos(), clock);
  }

  /** Reads back restore/<number>.json, if it is waiting, in place of what is here now. */
  async restore(): Promise<void> {
    await takeRestore(this.env.BACKUPS, this.name, async (file) => {
      await keepBefore(this.env.BACKUPS, this.name, this.dump(), clock);
      loadTables(durableTables(this.ctx.storage), DIARY_TABLES, file);
    });
  }
}
