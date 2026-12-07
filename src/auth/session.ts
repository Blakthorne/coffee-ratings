// Sign-in sessions. The browser holds a random token; the database holds only its
// SHA-256, so a copy of the database cannot be used to sign in. A session lasts about
// thirteen months and is renewed, at most once a day, whenever it is used.
import { createHash, randomBytes } from 'node:crypto';
import type { Context } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import type { Db } from '../db/client.ts';
import type { AppEnv } from '../env.ts';
import { type Clock, hoursSince, instantPlusDays, isBefore, nowString } from '../time/time.ts';

export const COOKIE = 'dialed_session';
const LIFETIME_DAYS = 396;
const RENEW_AFTER_HOURS = 24;

export const hashToken = (token: string): string => createHash('sha256').update(token).digest('hex');

function cookieOptions(c: Context<AppEnv>) {
  return {
    httpOnly: true,
    sameSite: 'Lax' as const,
    secure: c.var.config.secureCookies,
    path: '/',
    maxAge: LIFETIME_DAYS * 24 * 3600,
  };
}

/** A short description of the device, for the list of signed-in sessions. */
export function deviceLabel(userAgent: string | undefined): string {
  const ua = userAgent ?? '';
  const os = /iPhone/.test(ua)
    ? 'iPhone'
    : /iPad/.test(ua)
      ? 'iPad'
      : /Android/.test(ua)
        ? 'Android'
        : /Mac OS X/.test(ua)
          ? 'Mac'
          : /Windows/.test(ua)
            ? 'Windows'
            : /Linux/.test(ua)
              ? 'Linux'
              : 'A device';
  const browser = /Edg\//.test(ua)
    ? 'Edge'
    : /Firefox\//.test(ua)
      ? 'Firefox'
      : /Chrome\//.test(ua)
        ? 'Chrome'
        : /Safari\//.test(ua)
          ? 'Safari'
          : null;
  return browser ? `${browser} on ${os}` : os;
}

export async function startSession(c: Context<AppEnv>): Promise<void> {
  const token = randomBytes(32).toString('base64url');
  await c.var.db
    .insertInto('sessions')
    .values({
      tokenHash: hashToken(token),
      label: deviceLabel(c.req.header('User-Agent')),
      expiresAt: instantPlusDays(c.var.clock, LIFETIME_DAYS),
    })
    .execute();
  setCookie(c, COOKIE, token, cookieOptions(c));
}

/** The session's token hash if the cookie names a live session; renews it when due. */
export async function currentSession(c: Context<AppEnv>): Promise<string | null> {
  const token = getCookie(c, COOKIE);
  if (!token || token.length > 100) return null;
  const tokenHash = hashToken(token);
  const { db, clock } = c.var;
  const row = await db
    .selectFrom('sessions')
    .select(['tokenHash', 'lastSeenAt', 'expiresAt'])
    .where('tokenHash', '=', tokenHash)
    .executeTakeFirst();
  if (!row) return null;
  if (isBefore(row.expiresAt, nowString(clock))) {
    await db.deleteFrom('sessions').where('tokenHash', '=', tokenHash).execute();
    return null;
  }
  if (hoursSince(clock, row.lastSeenAt) >= RENEW_AFTER_HOURS) {
    await db
      .updateTable('sessions')
      .set({ lastSeenAt: nowString(clock), expiresAt: instantPlusDays(clock, LIFETIME_DAYS) })
      .where('tokenHash', '=', tokenHash)
      .execute();
    setCookie(c, COOKIE, token, cookieOptions(c));
  }
  return tokenHash;
}

export async function endSession(c: Context<AppEnv>): Promise<void> {
  const token = getCookie(c, COOKIE);
  if (token) await c.var.db.deleteFrom('sessions').where('tokenHash', '=', hashToken(token)).execute();
  deleteCookie(c, COOKIE, { path: '/' });
}

export async function sweepExpiredSessions(db: Db, clock: Clock): Promise<void> {
  await db.deleteFrom('sessions').where('expiresAt', '<', nowString(clock)).execute();
}
