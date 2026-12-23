import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { tokenValue } from '../../build/assets.ts';

const manifest = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8')) as Record<string, string>;

// The manifest is plain JSON, so it cannot name a token. This keeps its two colors the same
// as the tokens they stand for.
describe('the manifest', () => {
  it("gives Android the bar's color for the strip under it", () => {
    expect(manifest.theme_color).toBe(tokenValue('color-surface-raised'));
  });
  it("opens on the page's color", () => {
    expect(manifest.background_color).toBe(tokenValue('color-surface-page'));
  });
});
