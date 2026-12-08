import { describe, expect, it } from 'vitest';
import { testApp } from '../support/app.ts';

const html = async (res: Response) => (await res.text()).replace(/&#39;/g, "'").replace(/&quot;/g, '"');
const main = async (res: Response) => {
  const page = await html(res);
  return page.slice(page.indexOf('<main'), page.indexOf('</main>'));
};

describe('places', () => {
  it('shows the blank label before the first place', async () => {
    const { request } = await testApp();
    expect(await html(await request('/places'))).toContain('Your first café goes here');
  });

  it('adds a place to visit, then lists it there', async () => {
    const { post, request } = await testApp();
    const res = await post('/places', {
      name: 'Corner Counter',
      kind: 'cafe',
      city: 'Portland',
      want_to_visit: '1',
    });
    expect(res.headers.get('Location')).toBe('/places/1?done=place-saved');
    const list = await main(await request('/places'));
    expect(list).toContain('Want to visit');
    expect(list).toContain('Corner Counter');
    expect(list).toContain('Portland · Café');
  });

  it('only lets a visited place be a favorite', async () => {
    const { post, db, sqlite } = await testApp();
    await post('/places', { name: 'Corner Counter', kind: 'cafe', is_favorite: '1' });
    expect((await db.selectFrom('places').select('isFavorite').executeTakeFirstOrThrow()).isFavorite).toBe(0);
    sqlite.exec(
      "insert into cups (kind, drank_on, place_id, drink) values ('cafe', '2026-12-05', 1, 'cortado')",
    );
    await post('/places/1', { name: 'Corner Counter', kind: 'cafe', is_favorite: '1' });
    expect((await db.selectFrom('places').select('isFavorite').executeTakeFirstOrThrow()).isFavorite).toBe(1);
  });
});

describe('café cups', () => {
  it('logs a cup at a new place, typed right in the form', async () => {
    const { post, db, request } = await testApp();
    const page = await html(await request('/cups/new?at=cafe'));
    expect(page).toContain('Log a café cup');
    const res = await post('/cups/cafe', {
      new_place: 'Corner Counter',
      drink: 'cortado',
      milk: 'oat',
      price: '4.75',
      rating: '7',
      drank_on: '2026-12-06',
      drank_time: '09:30',
      back: '/',
    });
    expect(res.headers.get('Location')).toMatch(/^\/\?done=cup-saved&saved=%2Fcups%2F\d+$/);
    const cup = await db.selectFrom('cups').selectAll().executeTakeFirstOrThrow();
    expect(cup).toMatchObject({
      kind: 'cafe',
      placeId: 1,
      drink: 'cortado',
      milk: 'oat',
      priceCents: 475,
      rating: 14,
      bagId: null,
      doseDg: null,
    });
  });

  it('needs a place and a drink, and says so', async () => {
    const { post } = await testApp();
    const res = await post('/cups/cafe', { drank_on: '2026-12-06' });
    expect(res.status).toBe(422);
    const page = await html(res);
    expect(page).toContain('Pick where you had it, or type a new place.');
    expect(page).toContain('Pick what you ordered.');
  });

  it('starts the next café cup from the last one there', async () => {
    const { post, request } = await testApp();
    await post('/cups/cafe', {
      new_place: 'Corner Counter',
      drink: 'flat_white',
      milk: 'whole',
      drank_on: '2026-12-05',
    });
    const page = await html(await request('/cups/new?at=cafe'));
    expect(page).toMatch(/<option value="flat_white" selected="">/);
    expect(page).toMatch(/<option value="whole" selected="">/);
    expect(page).toContain('<span data-picker-text="true">Corner Counter</span>');
  });

  it('links a known coffee, keeps an unknown one as words, and stays out of the dial-in history', async () => {
    const { post, db, request, sqlite } = await testApp();
    sqlite.exec(`insert into roasters (id, name) values (1, 'North Lantern');
      insert into coffees (id, roaster_id, name) values (1, 1, 'Hambela Natural');`);
    await post('/cups/cafe', {
      new_place: 'Corner Counter',
      drink: 'espresso',
      coffee: 'hambela natural',
      rating: '9',
      drank_on: '2026-12-05',
    });
    await post('/cups/cafe', { place: '1', drink: 'filter', coffee: 'House blend', drank_on: '2026-12-06' });
    const cups = await db.selectFrom('cups').select(['coffeeId', 'coffeeText']).orderBy('id').execute();
    expect(cups).toEqual([
      { coffeeId: 1, coffeeText: null },
      { coffeeId: null, coffeeText: 'House blend' },
    ]);
    const coffee = await main(await request('/coffees/1'));
    expect(coffee).not.toContain('kx-history');
    const place = await main(await request('/places/1'));
    expect(place).toContain('Cups here');
    expect(place).toContain('Espresso');
    expect(place).toContain('House blend');
  });

  it('edits a café cup and orders it again', async () => {
    const { post, request, db } = await testApp();
    await post('/cups/cafe', { new_place: 'Corner Counter', drink: 'latte', drank_on: '2026-12-05' });
    const edit = await html(await request('/cups/1/edit'));
    expect(edit).toContain('Edit cup');
    expect(edit).toMatch(/<option value="latte" selected="">/);
    await post('/cups/1', {
      place: '1',
      drink: 'latte',
      rating: '6',
      drank_on: '2026-12-05',
      back: '/cups/1',
    });
    expect((await db.selectFrom('cups').select('rating').executeTakeFirstOrThrow()).rating).toBe(12);
    const page = await html(await request('/cups/1'));
    expect(page).toContain('Order again');
    expect(page).toContain('Back to Corner Counter');
  });
});
