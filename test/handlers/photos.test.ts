import { describe, expect, it } from 'vitest';
import { sweepOrphans } from '../../src/photos/store.ts';
import { movableClock, testApp } from '../support/app.ts';

async function photoApp() {
  const clock = movableClock();
  const t = await testApp({ clock });
  const upload = (bytes: number[], type = 'image/jpeg') => {
    const body = new FormData();
    body.append('photo', new Blob([new Uint8Array(bytes)], { type }), 'photo.jpg');
    return t.request('/photos', { method: 'POST', body });
  };
  /** Uploads a stand-in photo, different for each `n`, and gives its hash. */
  const shot = async (n: number) => ((await (await upload([0xff, 0xd8, n])).json()) as { sha: string }).sha;
  return { ...t, clock, upload, shot };
}

describe('photos', () => {
  it('attaches photos on save, shows them, and lets one go', async () => {
    const { shot, post, request, db, sqlite } = await photoApp();
    sqlite.exec(
      `insert into roasters (id, name) values (1, 'R'); insert into coffees (id, roaster_id, name) values (1, 1, 'Hambela');`,
    );
    const [a, b] = [await shot(1), await shot(2)];
    await post('/coffees/1', { roaster: 'R', name: 'Hambela', photo: [b, a] });
    const rows = await db
      .selectFrom('photos')
      .select(['sha256', 'position', 'width'])
      .orderBy('position')
      .execute();
    expect(rows).toEqual([
      { sha256: b, position: 0, width: 800 },
      { sha256: a, position: 1, width: 800 },
    ]);
    const page = await (await request('/coffees/1')).text();
    expect(page).toContain(`/photos/${b}-thumb.jpg`);
    expect(page).toContain('class="kx-thumbs"');
    const img = await request(`/photos/${a}.jpg`);
    expect(img.headers.get('Content-Type')).toBe('image/jpeg');
    expect(img.headers.get('Cache-Control')).toContain('private');
    await post('/coffees/1', { roaster: 'R', name: 'Hambela', photo: [a] });
    expect((await db.selectFrom('photos').select('sha256').execute()).map((r) => r.sha256)).toEqual([a]);
  });

  it('keeps a photo taken while adding a coffee, and one more when the coffee comes again', async () => {
    const { shot, post, request, db } = await photoApp();
    const front = await shot(1);
    await post('/coffees', { roaster: 'North Lantern', name: 'Hambela', photo: [front] });
    const shas = async () =>
      (await db.selectFrom('photos').select(['coffeeId', 'sha256']).orderBy('position').execute()).map(
        (r) => [r.coffeeId, r.sha256],
      );
    expect(await shas()).toEqual([[1, front]]);
    expect(await (await request('/coffees/1')).text()).toContain(`/photos/${front}-thumb.jpg`);
    // The same coffee bought again: the new bag's photo joins the first, which is kept.
    const next = await shot(2);
    await post('/coffees', { roaster: 'North Lantern', name: 'Hambela', photo: [next] });
    expect(await shas()).toEqual([
      [1, front],
      [1, next],
    ]);
  });

  it('skips a photo that is not there, and answers 404 for one', async () => {
    const { post, request, db } = await photoApp();
    await post('/coffees', { roaster: 'North Lantern', name: 'Hambela', photo: ['a'.repeat(64)] });
    expect(await db.selectFrom('photos').selectAll().execute()).toEqual([]);
    for (const name of [`${'a'.repeat(64)}.jpg`, 'x.jpg', '..%2F2%2Fx.jpg']) {
      expect((await request(`/photos/${name}`)).status, name).toBe(404);
    }
  });

  it('says plainly when a photo cannot be taken', async () => {
    const { upload, sqlite } = await photoApp();
    const unreadable = await upload([1, 2, 3], 'text/plain');
    expect(unreadable.status).toBe(422);
    expect(((await unreadable.json()) as { error: string }).error).toContain("isn't a photo Dialed can read");
    sqlite.exec(`insert into places (id, name) values (1, 'P');
      insert into photos (place_id, sha256, width, height, bytes) values (1, '${'b'.repeat(64)}', 1, 1, 1100000000)`);
    const full = await upload([0xff, 0xd8, 9]);
    expect(full.status).toBe(422);
    expect(((await full.json()) as { error: string }).error).toContain('have filled their shelf');
  });

  it('sweeps uploads that were never attached, after a day', async () => {
    const { shot, post, db, photos, clock } = await photoApp();
    const [kept, never] = [await shot(1), await shot(2)];
    await post('/coffees', { roaster: 'R', name: 'Hambela', photo: [kept] });
    expect(await sweepOrphans(db, photos.store, clock)).toBe(0);
    clock.set('2026-12-08T00:00:00.000Z');
    expect(await sweepOrphans(db, photos.store, clock)).toBe(2);
    expect([...photos.files.keys()].some((n) => n.startsWith(never))).toBe(false);
    expect(photos.files.has(`${kept}.jpg`)).toBe(true);
  });
});
