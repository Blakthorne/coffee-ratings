// The app around fresh, migrated, in-memory databases, for the handler and database tests.
// These run in Node, where they are quick; test/workers runs the same code on Cloudflare's
// own runtime. The clock only moves when told to, so dates in pages are predictable.
import { createHash } from 'node:crypto';
import { SqliteDialect } from 'kysely';
import { freshSqlite, type Sqlite } from '../../scripts/lib/databases.ts';
import { Accounts } from '../../src/accounts/accounts.ts';
import type { PasswordNews } from '../../src/accounts/mail.ts';
import { createSignIn } from '../../src/accounts/sign-in.tsx';
import type { Who } from '../../src/accounts/types.ts';
import { createApp } from '../../src/app.ts';
import { DIARY_TABLES, dumpTables } from '../../src/backup/tables.ts';
import { type AccountsDb, type Db, kyselyFor } from '../../src/db/client.ts';
import { NEW_DIARY_SQL } from '../../src/db/new-diary.ts';
import type { BackupTimes } from '../../src/env.ts';
import type { Envelope, Reply } from '../../src/modules/friends/parcel.ts';
import { PhotoError, type PhotoStore } from '../../src/photos/store.ts';
import { type Clock, fixedClock } from '../../src/time/time.ts';

export const ORIGIN = 'http://localhost:3000';
export const NOW = '2026-12-06T20:15:00.000Z';
export const OWNER = 'owner@example.com';
export const SITE = { origin: ORIGIN, hostname: 'localhost' };

/** The one password these tests take to be known from a leak. */
export const LEAKED = 'correcthorsebatterystaple';

export function movableClock(iso = NOW): Clock & { set(iso: string): void } {
  let clock = fixedClock(iso);
  return {
    now: () => clock.now(),
    set(next) {
      clock = fixedClock(next);
    },
  };
}

export function freshDb(): { sqlite: Sqlite; db: Db } {
  const sqlite = freshSqlite('diary');
  return { sqlite, db: kyselyFor(new SqliteDialect({ database: sqlite })) as Db };
}

/** A mailer that keeps what it is given, or fails when told to. */
export function memoryMail() {
  const sent: { to: string; code: string }[] = [];
  const invitations: { to: string; from: string; link: string }[] = [];
  const notices: ({ to: string } & PasswordNews)[] = [];
  const coffees: { to: string; from: string; site: string }[] = [];
  const mail = {
    down: false,
    async code(to: string, code: string) {
      if (mail.down) throw new Error('down');
      sent.push({ to, code });
    },
    async invitation(to: string, from: string, link: string) {
      if (mail.down) throw new Error('down');
      invitations.push({ to, from, link });
    },
    async newPassword(to: string, news: PasswordNews) {
      if (mail.down) throw new Error('down');
      notices.push({ to, ...news });
    },
    async coffee(to: string, from: string, site: string) {
      if (mail.down) throw new Error('down');
      coffees.push({ to, from, site });
    },
  };
  return { mail, sent, invitations, notices, coffees };
}

export async function freshAccounts(clock: Clock) {
  const post = memoryMail();
  const sqlite = freshSqlite('accounts');
  const db = kyselyFor(new SqliteDialect({ database: sqlite })) as AccountsDb;
  const accounts = new Accounts(db, clock, post.mail, async (password) => password === LEAKED);
  await accounts.ensureOwner(OWNER);
  return { sqlite, db, accounts, ...post };
}

/**
 * Photos kept in memory. A "photo" is anything that starts like a JPEG; what Cloudflare
 * Images really does with one is tested in test/workers/photos.test.ts.
 */
export function memoryPhotos(clock: Clock) {
  const files = new Map<string, { data: Uint8Array; at: number }>();
  const store: PhotoStore = {
    async save(upload) {
      const data = new Uint8Array(await upload.arrayBuffer());
      if (data[0] !== 0xff || data[1] !== 0xd8) {
        throw new PhotoError("That file isn't a photo Dialed can read. Try a JPEG, PNG or WebP.");
      }
      const sha = createHash('sha256').update(data).digest('hex');
      const at = clock.now().epochMilliseconds;
      files.set(`${sha}.jpg`, { data, at });
      files.set(`${sha}-thumb.jpg`, { data, at });
      return { sha, width: 800, height: 600, bytes: data.length };
    },
    async open(name) {
      const file = files.get(name);
      return file ? new Blob([new Uint8Array(file.data)]).stream() : null;
    },
    async copyFrom(from, sha) {
      const theirs = others.get(from);
      const data = theirs?.get(`${sha}.jpg`)?.data;
      if (!data) return false;
      const at = clock.now().epochMilliseconds;
      for (const name of [`${sha}.jpg`, `${sha}-thumb.jpg`]) files.set(name, { data, at });
      return true;
    },
    async measure(sha) {
      const file = files.get(`${sha}.jpg`);
      return file ? { width: 800, height: 600, bytes: file.data.length } : null;
    },
    async sweep(inUse, olderThanMs) {
      const gone = [...files].filter(([n, f]) => !inUse.has(n.slice(0, 64)) && f.at < olderThanMs);
      for (const [name] of gone) files.delete(name);
      return gone.length;
    },
  };
  /** Friends' folders, by their number, for photos that come with a coffee. */
  const others = new Map<string, Map<string, { data: Uint8Array; at: number }>>();
  return { files, store, others };
}

/** The way to friends' diaries: keeps what is sent, or loses it when told to. */
export function memoryPost() {
  const coffees: ({ to: number } & Envelope)[] = [];
  const replies: ({ to: number } & Reply)[] = [];
  const post = {
    down: false,
    async coffee(to: number, envelope: Envelope) {
      if (post.down) throw new Error('down');
      coffees.push({ to, ...envelope });
    },
    async reply(to: number, reply: Reply) {
      if (post.down) throw new Error('down');
      replies.push({ to, ...reply });
    },
  };
  return { post, coffees, replies };
}

type Fields = Record<string, string | string[]>;
type Fetcher = (request: Request) => Response | Promise<Response>;

/** Sends requests the way a browser on `origin` does, keeping cookies between them. */
export function browser(fetcher: Fetcher, origin = ORIGIN) {
  const jar = new Map<string, string>();
  const request = async (path: string, init: RequestInit = {}) => {
    const headers = new Headers(init.headers as HeadersInit);
    if (jar.size && !headers.has('Cookie')) {
      headers.set('Cookie', [...jar].map(([k, v]) => `${k}=${v}`).join('; '));
    }
    if (init.method && init.method !== 'GET' && !headers.has('Origin')) headers.set('Origin', origin);
    const res = await fetcher(new Request(new URL(path, origin), { ...init, headers, redirect: 'manual' }));
    for (const line of res.headers.getSetCookie()) {
      const [pair = '', ...rest] = line.split(';');
      const at = pair.indexOf('=');
      if (rest.some((r) => /^\s*max-age=0$/i.test(r))) jar.delete(pair.slice(0, at));
      else jar.set(pair.slice(0, at), pair.slice(at + 1));
    }
    return res;
  };
  const post = (path: string, fields: Fields, headers: Record<string, string> = {}) => {
    const body = new URLSearchParams();
    for (const [k, v] of Object.entries(fields)) {
      for (const one of Array.isArray(v) ? v : [v]) body.append(k, one);
    }
    return request(path, {
      method: 'POST',
      body: body.toString(),
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', ...headers },
    });
  };
  const postJson = (path: string, body: unknown) =>
    request(path, {
      method: 'POST',
      body: JSON.stringify(body),
      headers: { 'Content-Type': 'application/json' },
    });
  return { jar, request, post, postJson };
}

/**
 * The owner's diary, signed in. It asks for weights and times, as every diary from before
 * there was a choice does; `newcomer` starts it the way someone new gets theirs.
 */
export async function testApp(
  opts: { clock?: Clock; backups?: BackupTimes; origin?: string; newcomer?: boolean } = {},
) {
  const { sqlite, db } = freshDb();
  if (opts.newcomer) sqlite.exec(NEW_DIARY_SQL);
  const clock = opts.clock ?? fixedClock(NOW);
  const { db: accountsDb, accounts, mail, invitations, notices, coffees } = await freshAccounts(clock);
  const photos = memoryPhotos(clock);
  const friends = memoryPost();
  await db.updateTable('settings').set({ timeZone: 'America/New_York', temperatureUnit: 'F' }).execute();
  const app = createApp({
    db,
    transaction: (work) => db.transaction().execute(work),
    accounts,
    photos: photos.store,
    post: friends.post,
    backups: async () => opts.backups ?? { last: null, since: NOW },
    exportAll: () =>
      dumpTables(
        { rows: (sql) => sqlite.prepare(sql).all() as Record<string, unknown>[] },
        DIARY_TABLES,
        clock,
      ),
    clock,
  });
  const session = await accounts.checkSession(await accounts.startSession(1, 'Safari on Mac'));
  const who = session?.who as Who;
  /** The same app as someone else would see it. */
  const as = (person: Partial<Who>) =>
    browser((request) => app.fetch(request, { who: { ...who, ...person } }), opts.origin);
  return {
    ...{
      app,
      db,
      sqlite,
      clock,
      accounts,
      accountsDb,
      mail,
      invitations,
      notices,
      coffees,
      photos,
      friends,
      who,
      as,
    },
    ...as({}),
  };
}

/** The sign-in pages, with every code "sent" kept in `sent`. */
export async function testSignIn(opts: { clock?: Clock; origin?: string } = {}) {
  const clock = opts.clock ?? fixedClock(NOW);
  const { db, sqlite, accounts, mail, sent, invitations, notices } = await freshAccounts(clock);
  const app = createSignIn({ accounts, mail });
  const newBrowser = () => browser((request) => app.fetch(request), opts.origin);
  return {
    ...{ app, db, sqlite, accounts, clock, mail, sent, invitations, notices, newBrowser },
    ...newBrowser(),
  };
}

/** A page's words, with the apostrophes put back. */
export const words = async (res: Response) => (await res.text()).replace(/&#39;/g, "'");
