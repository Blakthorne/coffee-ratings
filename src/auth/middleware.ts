import type { Context, MiddlewareHandler } from 'hono';
import type { AppEnv } from '../env.ts';
import { currentSession } from './session.ts';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Refuses a form sent from another site. The app sits behind an HTTPS proxy and sees
 * plain http, so the expected origin comes from configuration, not from the request.
 */
export const originCheck: MiddlewareHandler<AppEnv> = async (c, next) => {
  if (SAFE_METHODS.has(c.req.method)) return next();
  const origin = c.req.header('Origin');
  const site = c.req.header('Sec-Fetch-Site');
  const allowed = origin ? origin === c.var.config.publicOrigin : site === 'same-origin';
  if (!allowed) return c.text('This form has to be sent from Dialed itself.', 403);
  return next();
};

const PUBLIC = [
  /^\/health$/,
  /^\/sign-in$/,
  /^\/assets\//,
  /^\/icons\//,
  /^\/manifest\.webmanifest$/,
  /^\/favicon\.ico$/,
];

export function isPublicPath(path: string): boolean {
  return PUBLIC.some((re) => re.test(path));
}

/** Only a path on this site may follow sign-in. */
export function safeNext(next: string | undefined | null): string {
  if (!next?.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return '/';
  if (next.startsWith('/sign-in')) return '/';
  return next;
}

export function goTo(c: Context, url: string): Response {
  if (c.req.header('HX-Request') === 'true') return c.body(null, 200, { 'HX-Redirect': url });
  return c.redirect(url, 303);
}

export const requireSession: MiddlewareHandler<AppEnv> = async (c, next) => {
  if (isPublicPath(c.req.path)) return next();
  const session = await currentSession(c);
  if (!session) {
    const url = new URL(c.req.url);
    const back = c.req.method === 'GET' ? `${url.pathname}${url.search}` : '/';
    const target = back === '/' ? '/sign-in' : `/sign-in?next=${encodeURIComponent(back)}`;
    return goTo(c, target);
  }
  c.set('sessionHash', session);
  return next();
};
