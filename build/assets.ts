// The files a page links, gathered into one folder that Cloudflare serves by itself,
// without waking the app: the design system's own files, straight from design/ so the app
// can never drift from the spec, plus htmx, the passkey library and the app's small extras.
//
// Pages import `dialed:assets` for each file's content version (so a browser may keep it
// for a year and still picks up a change on the next deploy) and for the page color, which
// the one <meta> outside CSS needs.
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import type { Plugin } from 'vite';

const ROOT = resolve(import.meta.dirname, '..');
export const ASSETS_DIR = resolve(ROOT, '.assets');

const from = (path: string) => resolve(ROOT, path);

/** Address → file, for the files linked with a version. */
const VERSIONED: Record<string, string> = {
  '/assets/tokens.css': from('design/tokens.css'),
  '/assets/components.css': from('design/interactive/components.css'),
  '/assets/components.js': from('design/interactive/components.js'),
  '/assets/htmx.min.js': from('node_modules/htmx.org/dist/htmx.min.js'),
  '/assets/webauthn.min.js': from('node_modules/@simplewebauthn/browser/dist/bundle/index.umd.min.js'),
  '/assets/app.css': from('public/app.css'),
  '/assets/app.js': from('public/app.js'),
  '/assets/home-screen.js': from('public/home-screen.js'),
  '/assets/passkeys.js': from('public/passkeys.js'),
  '/assets/transitions.js': from('public/transitions.js'),
  '/assets/fonts/fonts.css': from('design/fonts/fonts.css'),
  '/manifest.webmanifest': from('public/manifest.webmanifest'),
};

/** The rest keep their plain names, because a stylesheet or the manifest names them. */
function plain(): Record<string, string> {
  const files: Record<string, string> = {};
  for (const f of readdirSync(from('design/fonts')))
    if (f.endsWith('.woff2')) files[`/assets/fonts/${f}`] = from(`design/fonts/${f}`);
  for (const f of readdirSync(from('public/icons')))
    if (/\.(png|svg)$/.test(f)) files[`/icons/${f}`] = from(`public/icons/${f}`);
  return files;
}

// Cloudflare's rules file for headers on static files. A header matched by two rules is
// joined, so each Cache-Control pattern stands alone.
const HEADERS = `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: same-origin
  Cross-Origin-Resource-Policy: same-origin
  Strict-Transport-Security: max-age=31536000
/assets/*.css
  Cache-Control: public, max-age=31536000, immutable
/assets/*.js
  Cache-Control: public, max-age=31536000, immutable
/assets/fonts/*.woff2
  Cache-Control: public, max-age=31536000, immutable
/icons/*
  Cache-Control: public, max-age=86400
/manifest.webmanifest
  Cache-Control: public, max-age=86400
`;

const version = (file: string) => createHash('sha256').update(readFileSync(file)).digest('hex').slice(0, 10);

/** A token's value from the built tokens.css, for the few places outside CSS that need one. */
export function tokenValue(name: string): string {
  const m = new RegExp(`--${name}:\\s*([^;]+);`).exec(readFileSync(from('design/tokens.css'), 'utf8'));
  if (!m?.[1]) throw new Error(`token --${name} not found in design/tokens.css`);
  return m[1].trim();
}

export function gatherAssets(dir = ASSETS_DIR): void {
  rmSync(dir, { recursive: true, force: true });
  for (const [address, file] of Object.entries({ ...VERSIONED, ...plain() })) {
    const to = join(dir, address);
    mkdirSync(dirname(to), { recursive: true });
    cpSync(file, to);
  }
  writeFileSync(join(dir, '_headers'), HEADERS);
}

const ID = 'dialed:assets';

/** `gather: false` only answers the import, for tests that serve no files. */
export function dialedAssets(opts: { gather?: boolean } = {}): Plugin {
  return {
    name: 'dialed-assets',
    // Before Vite looks at its public folder, so the folder is there to be found. A preview
    // only serves what was already built.
    config(_config, { isPreview }) {
      if (opts.gather !== false && !isPreview) gatherAssets();
    },
    resolveId: (id) => (id === ID ? `\0${ID}` : undefined),
    load(id) {
      if (id !== `\0${ID}`) return undefined;
      const versions = Object.fromEntries(Object.entries(VERSIONED).map(([a, f]) => [a, version(f)]));
      return `export const versions = ${JSON.stringify(versions)};\nexport const pageColor = ${JSON.stringify(tokenValue('color-surface-page'))};\n`;
    },
  };
}
