// A fresh, migrated, in-memory database and an app around it, for handler and database
// tests. The clock is fixed so dates in pages are predictable.
import { createHash, randomBytes } from 'node:crypto';
import { createApp } from '../../src/app.ts';
import { hashPassword } from '../../src/auth/password.ts';
import { loadConfig } from '../../src/config.ts';
import { type Db, kyselyFor, openSqlite, type Sqlite } from '../../src/db/client.ts';
import { migrate } from '../../src/db/migrate.ts';
import { type Clock, fixedClock } from '../../src/time/time.ts';

export const ORIGIN = 'http://localhost:3000';
export const NOW = '2026-12-06T20:15:00.000Z';
export const PASSWORD = 'correct horse battery';

export function freshDb(): { sqlite: Sqlite; db: Db } {
  const sqlite = openSqlite(':memory:');
  migrate(sqlite);
  return { sqlite, db: kyselyFor(sqlite) };
}

let cachedHash: string | null = null;

export async function testApp(
  opts: { clock?: Clock; signedIn?: boolean; env?: Record<string, string> } = {},
) {
  const { sqlite, db } = freshDb();
  const clock = opts.clock ?? fixedClock(NOW);
  const config = loadConfig({ PUBLIC_ORIGIN: ORIGIN, DATA_DIR: '/nonexistent', ...opts.env });
  const app = createApp({ db, sqlite, config, clock });
  cachedHash ??= await hashPassword(PASSWORD);
  await db.insertInto('credentials').values({ id: 1, passwordHash: cachedHash }).execute();
  await db.updateTable('settings').set({ timeZone: 'America/New_York', temperatureUnit: 'F' }).execute();

  let cookie = '';
  if (opts.signedIn !== false) {
    const token = randomBytes(32).toString('base64url');
    await db
      .insertInto('sessions')
      .values({
        tokenHash: createHash('sha256').update(token).digest('hex'),
        expiresAt: '2027-12-06T20:15:00.000Z',
        lastSeenAt: NOW,
      })
      .execute();
    cookie = `dialed_session=${token}`;
  }

  const request = (path: string, init: RequestInit = {}) => {
    const headers = new Headers(init.headers);
    if (cookie && !headers.has('Cookie')) headers.set('Cookie', cookie);
    if (init.method && init.method !== 'GET' && !headers.has('Origin')) headers.set('Origin', ORIGIN);
    return app.request(path, { ...init, headers });
  };

  /** Posts a form the way a browser does. */
  const post = (
    path: string,
    fields: Record<string, string | string[]>,
    headers: Record<string, string> = {},
  ) => {
    const body = new URLSearchParams();
    for (const [k, v] of Object.entries(fields)) {
      for (const one of Array.isArray(v) ? v : [v]) body.append(k, one);
    }
    return request(path, {
      method: 'POST',
      body,
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', ...headers },
    });
  };

  return { app, db, sqlite, clock, request, post };
}
