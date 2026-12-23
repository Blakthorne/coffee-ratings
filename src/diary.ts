// One person's Dialed: a Durable Object with a private database that holds only their
// coffee, and the app that shows it. There is one per person, named by their number, so
// nothing in a page or a query can reach anyone else's. The one thing that passes between
// two of them is a coffee someone chose to send, and what the other thought of it.
import { retryable } from 'cloudflare:durable-objects';
import { DurableObject } from 'cloudflare:workers';
import type { AccountsApi, Who } from './accounts/types.ts';
import { createApp } from './app.ts';
import { keepBefore, keepNightly, takeRestore } from './backup/files.ts';
import { DIARY_TABLES, dumpTables, durableTables, loadTables } from './backup/tables.ts';
import { type Db, kyselyFor } from './db/client.ts';
import { durableDialect } from './db/durable.ts';
import { appliedVersions, durableTarget, migrate, parseMigrations } from './db/migrate.ts';
import { NEW_DIARY_SQL } from './db/new-diary.ts';
import { keepCoffee, keepReply, sendWaiting } from './modules/friends/delivery.ts';
import type { Envelope, Post, Reply } from './modules/friends/parcel.ts';
import { r2Photos, sweepOrphans } from './photos/store.ts';
import { systemClock as clock, nowString } from './time/time.ts';

const migrations = parseMigrations(
  import.meta.glob<string>('../db/migrations/*.sql', { query: '?raw', import: 'default', eager: true }),
);

/** What one diary may ask of another. */
type FriendsDiary = {
  receive(envelope: Envelope): Promise<void>;
  hear(reply: Reply): Promise<void>;
};

export class Diary extends DurableObject<Env> {
  static {
    // Both keep only the first of anything, so Cloudflare may repeat a call that was cut off.
    retryable(Diary.prototype.receive, Diary.prototype.hear);
  }

  private readonly db: Db;
  private readonly accounts: AccountsApi;
  private readonly app: ReturnType<typeof createApp>;
  /** The person's number, which names this object, its photos and its backups. */
  private readonly name: string;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    if (!ctx.id.name) throw new Error('A diary is opened by its person’s number.');
    this.name = ctx.id.name;
    this.db = kyselyFor(durableDialect(ctx.storage.sql)) as Db;
    this.accounts = ctx.exports.Accounts.getByName('accounts');
    this.app = createApp({
      db: this.db,
      transaction: (work) => ctx.storage.transaction(() => work(this.db)),
      accounts: this.accounts,
      photos: this.photos(),
      post: this.post(),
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

  private post(): Post {
    const diary = (person: number): FriendsDiary => this.ctx.exports.Diary.getByName(String(person));
    return {
      coffee: (to, envelope) => diary(to).receive(envelope),
      reply: (to, reply) => diary(to).hear(reply),
    };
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

  // ---------- between friends ----------
  /** A coffee from a friend's diary. One already here is left as it is. */
  async receive(envelope: Envelope): Promise<void> {
    const isNew = await keepCoffee({ db: this.db, photos: this.photos(), clock }, envelope);
    if (isNew) await this.accounts.tellOfCoffee(Number(this.name), envelope.fromName, envelope.site);
  }

  /** What a friend thought of a coffee sent from here. */
  async hear(reply: Reply): Promise<void> {
    await keepReply({ db: this.db, clock }, reply);
  }

  /** The hour's work: whatever has not reached a friend yet is sent again. */
  async sendWaiting(): Promise<void> {
    await sendWaiting({ db: this.db, post: this.post(), clock }, Number(this.name));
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
