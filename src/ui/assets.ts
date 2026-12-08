// The files a page links: the design system's own files, read straight from design/ so
// the app can never drift from the spec, plus htmx and the app's small extras. Each is
// read once at start-up and served from memory under a content-hash version, so a
// browser may cache it for a year and still picks up a change on the next deploy.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { Context } from 'hono';
import { DESIGN_DIR, PUBLIC_DIR, ROOT } from '../paths.ts';

type Asset = { body: Buffer; type: string; version: string; immutable: boolean };

const TYPES: Record<string, string> = {
  css: 'text/css; charset=utf-8',
  js: 'text/javascript; charset=utf-8',
  woff2: 'font/woff2',
  svg: 'image/svg+xml',
  png: 'image/png',
  webmanifest: 'application/manifest+json; charset=utf-8',
  txt: 'text/plain; charset=utf-8',
};

function load(file: string, immutable = true): Asset {
  const body = readFileSync(file);
  const ext = file.split('.').pop() ?? '';
  return {
    body,
    type: TYPES[ext] ?? 'application/octet-stream',
    version: createHash('sha256').update(body).digest('hex').slice(0, 10),
    immutable,
  };
}

function build(): Map<string, Asset> {
  const map = new Map<string, Asset>();
  map.set('/assets/tokens.css', load(join(DESIGN_DIR, 'tokens.css')));
  map.set('/assets/components.css', load(join(DESIGN_DIR, 'interactive/components.css')));
  map.set('/assets/components.js', load(join(DESIGN_DIR, 'interactive/components.js')));
  map.set('/assets/htmx.min.js', load(resolve(ROOT, 'node_modules/htmx.org/dist/htmx.min.js')));
  map.set('/assets/app.css', load(join(PUBLIC_DIR, 'app.css')));
  map.set('/assets/app.js', load(join(PUBLIC_DIR, 'app.js')));
  map.set('/assets/transitions.js', load(join(PUBLIC_DIR, 'transitions.js')));
  for (const f of readdirSync(join(DESIGN_DIR, 'fonts'))) {
    if (/\.(css|woff2)$/.test(f)) map.set(`/assets/fonts/${f}`, load(join(DESIGN_DIR, 'fonts', f), false));
  }
  map.set('/manifest.webmanifest', load(join(PUBLIC_DIR, 'manifest.webmanifest'), false));
  for (const f of readdirSync(join(PUBLIC_DIR, 'icons'))) {
    if (/\.(png|svg)$/.test(f)) map.set(`/icons/${f}`, load(join(PUBLIC_DIR, 'icons', f), false));
  }
  return map;
}

let assets: Map<string, Asset> | null = null;
const all = () => {
  assets ??= build();
  return assets;
};

/** The URL to link: the path plus its content version. */
export function assetUrl(path: string): string {
  const a = all().get(path);
  return a ? `${path}?v=${a.version}` : path;
}

export function serveAsset(c: Context): Response | null {
  const a = all().get(c.req.path);
  if (!a) return null;
  const versioned = c.req.query('v') === a.version;
  const cache = versioned && a.immutable ? 'public, max-age=31536000, immutable' : 'public, max-age=86400';
  return c.body(new Uint8Array(a.body), 200, { 'Content-Type': a.type, 'Cache-Control': cache });
}

/** A token's value read from the built tokens.css, for the few places outside CSS that need one. */
export function tokenValue(name: string): string {
  const css = readFileSync(join(DESIGN_DIR, 'tokens.css'), 'utf8');
  const m = new RegExp(`--${name}:\\s*([^;]+);`).exec(css);
  if (!m?.[1]) throw new Error(`token --${name} not found in design/tokens.css`);
  return m[1].trim();
}
