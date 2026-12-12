import { mkdtempSync, readdirSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { sweepOrphans } from '../../src/photos/store.ts';
import { fixedClock } from '../../src/time/time.ts';
import { ORIGIN, testApp } from '../support/app.ts';

async function bigPhoto() {
  // A 4000 x 3000 photo of noise, which compresses badly, with a copyright in its metadata.
  const raw = Buffer.alloc(4000 * 3000 * 3);
  for (let i = 0; i < raw.length; i += 1) raw[i] = (i * 2654435761) % 251;
  return sharp(raw, { raw: { width: 4000, height: 3000, channels: 3 } })
    .withExif({ IFD0: { Copyright: 'Someone' } })
    .jpeg({ quality: 95 })
    .toBuffer();
}

async function photoApp() {
  const dataDir = mkdtempSync(join(tmpdir(), 'dialed-photos-'));
  const t = await testApp({ env: { DATA_DIR: dataDir } });
  const upload = (bytes: Buffer, type = 'image/jpeg') => {
    const body = new FormData();
    body.append('photo', new Blob([new Uint8Array(bytes)], { type }), 'photo.jpg');
    return t.request('/photos', { method: 'POST', body, headers: { Origin: ORIGIN } });
  };
  return { ...t, dataDir, photosDir: join(dataDir, 'photos'), upload };
}

describe('photos', () => {
  it('re-encodes, shrinks and strips an upload, and names it by its hash', async () => {
    const { upload, photosDir } = await photoApp();
    const res = await upload(await bigPhoto());
    expect(res.status).toBe(200);
    const json = (await res.json()) as { sha: string; thumb: string; bytes: number };
    expect(json.sha).toMatch(/^[0-9a-f]{64}$/);
    expect(json.bytes).toBeLessThan(1024 * 1024 * 1.5);
    const meta = await sharp(join(photosDir, `${json.sha}.jpg`)).metadata();
    expect(Math.max(meta.width ?? 0, meta.height ?? 0)).toBe(2048);
    expect(meta.exif).toBeUndefined();
    const thumb = await sharp(join(photosDir, `${json.sha}-thumb.jpg`)).metadata();
    expect([thumb.width, thumb.height]).toEqual([480, 480]);
  });

  it("says plainly when a file isn't a photo it can read", async () => {
    const { upload } = await photoApp();
    const res = await upload(Buffer.from('not a picture'), 'text/plain');
    expect(res.status).toBe(422);
    expect(((await res.json()) as { error: string }).error).toContain(
      "That file isn't a photo Dialed can read.",
    );
  });

  it('attaches photos on save, shows them, and lets one go', async () => {
    const { upload, post, request, db, sqlite } = await photoApp();
    sqlite.exec(
      `insert into roasters (id, name) values (1, 'R'); insert into coffees (id, roaster_id, name) values (1, 1, 'Hambela');`,
    );
    const a = (
      (await (
        await upload(
          await sharp({ create: { width: 800, height: 600, channels: 3, background: '#884422' } })
            .jpeg()
            .toBuffer(),
        )
      ).json()) as { sha: string }
    ).sha;
    const b = (
      (await (
        await upload(
          await sharp({ create: { width: 600, height: 800, channels: 3, background: '#224488' } })
            .jpeg()
            .toBuffer(),
        )
      ).json()) as { sha: string }
    ).sha;
    await post('/coffees/1', { roaster: 'R', name: 'Hambela', photo: [b, a] });
    const rows = await db.selectFrom('photos').select(['sha256', 'position']).orderBy('position').execute();
    expect(rows.map((r) => r.sha256)).toEqual([b, a]);
    const page = await (await request('/coffees/1')).text();
    expect(page).toContain(`/photos/${b}-thumb.jpg`);
    expect(page).toContain('class="kx-thumbs"');
    const img = await request(`/photos/${a}.jpg`);
    expect(img.headers.get('Content-Type')).toBe('image/jpeg');
    await post('/coffees/1', { roaster: 'R', name: 'Hambela', photo: [a] });
    expect((await db.selectFrom('photos').select('sha256').execute()).map((r) => r.sha256)).toEqual([a]);
  });

  it('keeps a photo taken while adding a coffee, and one more when the coffee comes again', async () => {
    const { upload, post, request, db } = await photoApp();
    const shot = async (background: string) =>
      (
        (await (
          await upload(
            await sharp({ create: { width: 400, height: 300, channels: 3, background } })
              .jpeg()
              .toBuffer(),
          )
        ).json()) as { sha: string }
      ).sha;
    const front = await shot('#884422');
    await post('/coffees', { roaster: 'North Lantern', name: 'Hambela', photo: [front] });
    const shas = async () =>
      (await db.selectFrom('photos').select(['coffeeId', 'sha256']).orderBy('position').execute()).map(
        (r) => [r.coffeeId, r.sha256],
      );
    expect(await shas()).toEqual([[1, front]]);
    expect(await (await request('/coffees/1')).text()).toContain(`/photos/${front}-thumb.jpg`);
    // The same coffee bought again: the new bag's photo joins the first, which is kept.
    const next = await shot('#224488');
    await post('/coffees', { roaster: 'North Lantern', name: 'Hambela', photo: [next] });
    expect(await shas()).toEqual([
      [1, front],
      [1, next],
    ]);
  });

  it('sweeps uploads that were never attached, after a day', async () => {
    const { upload, photosDir, db } = await photoApp();
    const sha = (
      (await (
        await upload(
          await sharp({ create: { width: 50, height: 50, channels: 3, background: '#000' } })
            .jpeg()
            .toBuffer(),
        )
      ).json()) as { sha: string }
    ).sha;
    writeFileSync(join(photosDir, 'not-a-photo.txt'), 'x');
    const old = new Date('2026-12-04T00:00:00Z');
    for (const f of [`${sha}.jpg`, `${sha}-thumb.jpg`]) utimesSync(join(photosDir, f), old, old);
    expect(statSync(join(photosDir, `${sha}.jpg`)).mtimeMs).toBeLessThan(Date.parse('2026-12-05T00:00:00Z'));
    const removed = await sweepOrphans(db, photosDir, fixedClock('2026-12-06T20:15:00.000Z'));
    expect(removed).toBe(2);
    expect(readdirSync(photosDir)).toEqual(['not-a-photo.txt']);
  });
});
