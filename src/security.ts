// Headers on every page (static files get theirs from build/assets.ts). The page loads only its own files: no inline scripts (htmx
// runs with eval off), no third-party anything. Inline style attributes are allowed
// because the design system sets data such as a bar's length through them.
import type { MiddlewareHandler } from 'hono';

const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  // data: carries the design system's icons (CSS masks of inline SVG); blob: shows a
  // photo while it uploads.
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self'",
  "manifest-src 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "base-uri 'none'",
  "object-src 'none'",
].join('; ');

/** Sets them on one response. `https` adds the promise to stay on https. */
export function addSecurityHeaders(h: Headers, https: boolean): void {
  h.set('Content-Security-Policy', CSP);
  h.set('X-Content-Type-Options', 'nosniff');
  h.set('X-Frame-Options', 'DENY');
  h.set('Referrer-Policy', 'same-origin');
  h.set('Cross-Origin-Opener-Policy', 'same-origin');
  h.set('Cross-Origin-Resource-Policy', 'same-origin');
  // The camera opens through the file picker, which needs no permission here.
  h.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=()');
  if (https) h.set('Strict-Transport-Security', 'max-age=31536000');
}

export const securityHeaders: MiddlewareHandler = async (c, next) => {
  await next();
  addSecurityHeaders(c.res.headers, new URL(c.req.url).protocol === 'https:');
};
