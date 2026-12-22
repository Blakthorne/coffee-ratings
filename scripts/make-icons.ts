// Draws the app icon and writes every size the phones and browsers ask for into
// public/icons/. The mark is the Coffee label's rule and diamond, inside the label's
// frame, in Dialed's own colors read from design/tokens.css. Run: pnpm tsx scripts/make-icons.ts
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import sharp from 'sharp';
import { tokenValue } from '../build/assets.ts';
import { ROOT } from './lib/databases.ts';

const ground = tokenValue('color-surface-page');
const ink = tokenValue('color-text-secondary');
const crema = tokenValue('color-action-primary');

/** `pad` is the share of the square kept clear around the mark (maskable icons need more). */
function svg(pad: number, rounded: boolean): string {
  const s = 512;
  const inset = s * pad;
  const frame = { x: inset, y: inset, w: s - inset * 2, h: s - inset * 2 };
  const cx = s / 2;
  const cy = s / 2;
  const d = frame.w * 0.075;
  const rule = frame.w * 0.26;
  const gap = d * 1.9;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${s} ${s}" width="${s}" height="${s}" role="img">
  <title>Dialed</title>
  <rect width="${s}" height="${s}" rx="${rounded ? s * 0.22 : 0}" fill="${ground}"/>
  <rect x="${frame.x}" y="${frame.y}" width="${frame.w}" height="${frame.h}" rx="${frame.w * 0.06}" fill="none" stroke="${ink}" stroke-opacity=".55" stroke-width="${s * 0.012}"/>
  <line x1="${cx - gap - rule}" y1="${cy}" x2="${cx - gap}" y2="${cy}" stroke="${ink}" stroke-width="${s * 0.014}" stroke-linecap="round"/>
  <line x1="${cx + gap}" y1="${cy}" x2="${cx + gap + rule}" y2="${cy}" stroke="${ink}" stroke-width="${s * 0.014}" stroke-linecap="round"/>
  <rect x="${cx - d}" y="${cy - d}" width="${d * 2}" height="${d * 2}" fill="${crema}" transform="rotate(45 ${cx} ${cy})"/>
</svg>`;
}

const out = (name: string) => resolve(ROOT, 'public/icons', name);

writeFileSync(out('icon.svg'), svg(0.17, true));
const square = Buffer.from(svg(0.17, false));
const maskable = Buffer.from(svg(0.27, false));
await sharp(square).resize(180, 180).png().toFile(out('apple-touch-icon.png'));
await sharp(square).resize(192, 192).png().toFile(out('icon-192.png'));
await sharp(square).resize(512, 512).png().toFile(out('icon-512.png'));
await sharp(maskable).resize(512, 512).png().toFile(out('icon-maskable-512.png'));

// The two shortcuts a long press on the icon offers on Android (public/manifest.webmanifest):
// each is one of the design system's own icons on a disc. Log a cup is the Log button
// itself, the plus on crema; Add a coffee is the Coffees icon on the page's color.
function shortcut(icon: string, disc: string, mark: string): Buffer {
  const path = /<path d="([^"]+)"/.exec(
    readFileSync(resolve(ROOT, 'design/icons', `${icon}.svg`), 'utf8'),
  )?.[1];
  if (!path) throw new Error(`design/icons/${icon}.svg has no path`);
  // The icon's own 256-unit drawing, at half the disc's width, in its middle.
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <circle cx="256" cy="256" r="256" fill="${disc}"/>
  <path transform="translate(128 128)" fill="${mark}" d="${path}"/>
</svg>`);
}
await sharp(shortcut('add', crema, tokenValue('color-action-primary-text')))
  .resize(192, 192)
  .png()
  .toFile(out('shortcut-log.png'));
await sharp(shortcut('coffees', ground, tokenValue('color-text-primary')))
  .resize(192, 192)
  .png()
  .toFile(out('shortcut-coffee.png'));
console.log('Wrote public/icons/');
