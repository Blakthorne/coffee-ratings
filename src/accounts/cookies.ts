// The cookies signing in uses, and what a device is called in the list of signed-in ones.
import type { CookieOptions } from 'hono/utils/cookie';
import { CODE_MINUTES, SESSION_DAYS } from './accounts.ts';

// Dialed may share its domain with other sites. The __Host- prefix makes a browser refuse
// one of these cookies from anywhere but Dialed's own address, so a neighbor cannot plant
// one. Browsers allow the prefix only over https, so development goes without.
const named = (name: string) => (secure: boolean) => (secure ? `__Host-${name}` : name);

/** Holds a signed-in device's token. */
export const sessionCookieName = named('dialed_session');
/** Ties an emailed code to the browser that asked for it. */
export const flowCookieName = named('dialed_code');

const base = (secure: boolean): CookieOptions => ({ httpOnly: true, sameSite: 'Lax', secure, path: '/' });

export const sessionCookie = (secure: boolean): CookieOptions => ({
  ...base(secure),
  maxAge: SESSION_DAYS * 24 * 3600,
});

export const flowCookie = (secure: boolean): CookieOptions => ({
  ...base(secure),
  maxAge: CODE_MINUTES * 60,
});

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
