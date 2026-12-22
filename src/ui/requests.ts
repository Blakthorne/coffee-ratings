// What both halves of Dialed (signing in, and a diary) do with every request.
import type { Context, MiddlewareHandler } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import type { Site } from '../accounts/types.ts';
import { isLocalPath } from './http.ts';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/** The address in the browser. Cloudflare answers for it, so the request can be trusted. */
export function siteOf(c: Context): Site {
  const { origin, hostname } = new URL(c.req.url);
  return { origin, hostname };
}

/** Refuses a form sent from another site. */
export const originCheck: MiddlewareHandler = async (c, next) => {
  if (SAFE_METHODS.has(c.req.method)) return next();
  const origin = c.req.header('Origin');
  const allowed = origin ? origin === siteOf(c).origin : c.req.header('Sec-Fetch-Site') === 'same-origin';
  if (!allowed) return c.text('This form has to be sent from Dialed itself.', 403);
  return next();
};

/** No request body over 1 MB, except a photo upload (which has its own, larger limit). */
export const formLimit: MiddlewareHandler = (c, next) => {
  if (c.req.path === '/photos') return next();
  return bodyLimit({
    maxSize: 1024 * 1024,
    onError: (c) => c.text('That is more than a form can send.', 413),
  })(c, next);
};

// Every page shows live data, so none is ever reused without asking the server again
// (no-cache). It is not no-store: that would also forbid the browser from keeping the
// page you just left, and Back would have to load it afresh instead of showing it at
// once. A kept page that has gone out of date reloads itself (public/app.js).
export const askAgain: MiddlewareHandler = async (c, next) => {
  await next();
  if (!c.res.headers.has('Cache-Control')) c.res.headers.set('Cache-Control', 'private, no-cache');
};

/** Only a path on this site may follow sign-in. */
export function safeNext(next: string | undefined | null): string {
  if (!next || !isLocalPath(next)) return '/';
  if (next.startsWith('/sign-in')) return '/';
  return next;
}

export function goTo(c: Context, url: string): Response {
  if (c.req.header('HX-Request') === 'true') return c.body(null, 200, { 'HX-Redirect': url });
  return c.redirect(url, 303);
}
