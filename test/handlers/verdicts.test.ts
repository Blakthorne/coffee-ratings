import { describe, expect, it } from 'vitest';
import { testApp } from '../support/app.ts';

const html = async (res: Response) => (await res.text()).replace(/&#39;/g, "'").replace(/&quot;/g, '"');
/** Only the list of results, not the Log sheet (which names open bags too). */
const results = async (res: Response) => {
  const page = await html(res);
  return page.slice(page.indexOf('id="coffee-results"'), page.indexOf('</main>'));
};

async function setup() {
  const t = await testApp();
  t.sqlite.exec(`
    insert into roasters (id, name) values (1, 'North Lantern'), (2, 'Tidewater Coffee');
    insert into coffees (id, roaster_id, name, country, process, want_to_try) values
      (1, 1, 'Hambela Natural', 'ET', 'natural', 0),
      (2, 2, 'Kiamabara AA', 'KE', 'washed', 0),
      (3, 2, 'Gesha Village', 'ET', 'washed', 1);
    insert into bags (id, coffee_id, opened_on) values (1, 1, '2026-12-01'), (2, 2, '2026-11-01');
    update bags set finished_on = '2026-11-20' where id = 2;
    insert into brewers (id, name, family) values (1, 'V60', 'pour_over');
    insert into cups (kind, drank_on, coffee_id, bag_id, brewer_id, family, rating, grind_text)
      values ('home', '2026-12-02', 1, 1, 1, 'pour_over', 15, null),
             ('home', '2026-11-10', 2, 2, 1, 'pour_over', 18, null);`);
  return t;
}

describe('verdicts', () => {
  it("asks for the bag's verdict when it is finished", async () => {
    const { post, request } = await setup();
    const res = await post('/bags/1/finish', {});
    const to = res.headers.get('Location') ?? '';
    expect(to).toBe('/bags/1/verdict?back=%2Fcoffees%2F1&done=bag-finished');
    const page = await html(await request(to));
    expect(page).toContain('Your verdict');
    expect(page).toContain('Bag finished.');
    // The label line is about this bag: when it was opened or roasted, and its own cups.
    expect(page).toContain('Best 7.5 · Average 7.5');
  });

  it("saves a bag's verdict, which the coffee then shows in lists and on its label", async () => {
    const { post, request, db } = await setup();
    const res = await post('/bags/1/verdict?back=%2Fcoffees%2F1', {
      rating: '8',
      rating_half: '1',
      buy_again: 'yes',
      verdict_notes: 'Jammy and loud. Brilliant at 0.8.1.',
    });
    expect(res.headers.get('Location')).toBe('/coffees/1?done=verdict-saved');
    const bag = await db.selectFrom('bags').selectAll().where('id', '=', 1).executeTakeFirstOrThrow();
    expect(bag).toMatchObject({ verdictRating: 17, verdictNotes: 'Jammy and loud. Brilliant at 0.8.1.' });
    // The database copies the newest bag's verdict to the coffee.
    const coffee = await db.selectFrom('coffees').selectAll().where('id', '=', 1).executeTakeFirstOrThrow();
    expect(coffee).toMatchObject({ verdictRating: 17, buyAgain: 'yes' });
    const page = await html(await request('/coffees/1'));
    expect(page).toMatch(/<div class="kx-label__verdict"><dt>Verdict<\/dt><dd>8\.5<\/dd><\/div>/);
    expect(page).toContain('Buy again');
    // The bag's row ends in its verdict, and the average of its cups moves to the small line.
    expect(page).toMatch(
      /Opened Tuesday · 1 cup · average 7\.5[\s\S]*?<span class="kx-vh">Verdict <\/span>8\.5/,
    );
    const bagPage = await html(await request('/bags/1'));
    expect(bagPage).toContain('Jammy and loud. Brilliant at 0.8.1.');
    expect(bagPage).toContain('Would buy again: yes');
    const list = await html(await request('/coffees'));
    expect(list).toMatch(/Hambela Natural[\s\S]*?<span class="kx-vh">Rating <\/span>8\.5/);
  });

  it('keeps 10 as the top', async () => {
    const { post } = await setup();
    const res = await post('/bags/1/verdict', { rating: '10', rating_half: '1' });
    expect(res.status).toBe(422);
    expect(await html(res)).toContain('10 is the top of the scale, so it has no half.');
  });

  it("keeps each bag's verdict apart, and shows the newest on the coffee", async () => {
    const { post, request, db, sqlite } = await setup();
    sqlite.exec(`
      insert into bags (id, coffee_id, roast_date, opened_on) values (3, 1, '2026-12-03', '2026-12-05');
      insert into cups (kind, drank_on, coffee_id, bag_id, brewer_id, family, rating)
        values ('home', '2026-12-06', 1, 3, 1, 'pour_over', 12);`);
    await post('/bags/1/verdict', { rating: '8', rating_half: '1' });
    await post('/bags/3/verdict', { rating: '6' });
    const verdictOf = async () =>
      (await db.selectFrom('coffees').select('verdictRating').where('id', '=', 1).executeTakeFirstOrThrow())
        .verdictRating;
    expect(await verdictOf()).toBe(12);
    const page = await html(await request('/coffees/1'));
    expect(page).toMatch(/<div class="kx-label__verdict"><dt>Verdict<\/dt><dd>6\.0<\/dd><\/div>/);
    expect(page).toMatch(/Roasted Dec 3[\s\S]*?<span class="kx-vh">Verdict <\/span>6\.0/);
    expect(page).toMatch(/Opened Tuesday[\s\S]*?<span class="kx-vh">Verdict <\/span>8\.5/);
    // The cup history names the bag each run of cups came from.
    expect(page).toContain(
      '<div class="kx-history__bag"><span>Roasted Dec 3</span><span>Verdict 6.0</span></div>',
    );
    // Taking the newest verdict back leaves the coffee showing the one before it.
    await post('/bags/3/verdict', { rating: '' });
    expect(await verdictOf()).toBe(17);
    expect(await html(await request('/coffees/1'))).toContain('<span>No verdict yet</span>');
  });

  it('names no bag in the history of a coffee bought once', async () => {
    const { request } = await setup();
    expect(await html(await request('/coffees/1'))).not.toContain('kx-history__bag');
  });

  it("sends a coffee's verdict address to the bag in hand", async () => {
    const { request } = await setup();
    const res = await request('/coffees/1/verdict');
    expect(res.status).toBe(303);
    expect(res.headers.get('Location')).toBe('/bags/1/verdict?back=%2Fcoffees%2F1');
  });

  it('lets a coffee with no bags keep a verdict of its own', async () => {
    const { post, request, db } = await setup();
    expect((await request('/coffees/3/verdict')).status).toBe(200);
    const res = await post('/coffees/3/verdict', { rating: '7', buy_again: 'maybe' });
    expect(res.headers.get('Location')).toBe('/coffees/3?done=verdict-saved');
    const coffee = await db.selectFrom('coffees').selectAll().where('id', '=', 3).executeTakeFirstOrThrow();
    expect(coffee).toMatchObject({ verdictRating: 14, buyAgain: 'maybe', wantToTry: 0 });
  });

  it('lists a finished bag with no verdict beside the cups not rated yet', async () => {
    const { post, request } = await setup();
    const home = await html(await request('/'));
    expect(home).toContain('Not rated yet');
    expect(home).toMatch(
      /href="\/bags\/2\/verdict\?back=\/"[\s\S]*?Kiamabara AA[\s\S]*?The bag you finished Nov 20 · no verdict yet/,
    );
    await post('/bags/2/verdict', { rating: '9' });
    expect(await html(await request('/'))).not.toContain('no verdict yet');
  });
});

describe('finding a coffee', () => {
  it('searches by country, process, roaster and name', async () => {
    const { request } = await setup();
    const kenya = await results(await request('/coffees?q=kenya'));
    expect(kenya).toContain('Kiamabara AA');
    expect(kenya).not.toContain('Hambela Natural');
    const natural = await results(await request('/coffees?q=natural'));
    expect(natural).toContain('Hambela Natural');
    expect(natural).not.toContain('Kiamabara AA');
    const roaster = await results(await request('/coffees?q=tidewater'));
    expect(roaster).toContain('Gesha Village');
    expect(roaster).not.toContain('Hambela Natural');
  });

  it('says so kindly when nothing matches', async () => {
    const { request } = await setup();
    const page = await html(await request('/coffees?q=geisha%20xyz'));
    expect(page).toContain('Nothing matches "geisha xyz". Try a roaster or a country instead.');
  });

  it('filters by want to try, open bags and rating', async () => {
    const { request } = await setup();
    const want = await results(await request('/coffees?show=want'));
    expect(want).toContain('Gesha Village');
    expect(want).not.toContain('Kiamabara AA');
    const open = await results(await request('/coffees?show=open'));
    expect(open).toContain('Hambela Natural');
    expect(open).not.toContain('Kiamabara AA');
    const top = await results(await request('/coffees?show=top'));
    expect(top).toContain('Kiamabara AA');
    expect(top).not.toContain('Hambela Natural');
  });
});
