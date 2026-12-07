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
  it('asks for a verdict when a bag is finished', async () => {
    const { post, request } = await setup();
    const res = await post('/bags/1/finish', {});
    const to = res.headers.get('Location') ?? '';
    expect(to).toBe('/coffees/1/verdict?back=%2Fcoffees%2F1&done=bag-finished');
    const page = await html(await request(to));
    expect(page).toContain('Your verdict');
    expect(page).toContain('Bag finished.');
    expect(page).toContain('Average 7.5');
  });

  it('saves a verdict, which then leads in lists and on the label', async () => {
    const { post, request, db } = await setup();
    const res = await post('/coffees/1/verdict?back=%2Fcoffees%2F1', {
      rating: '8',
      rating_half: '1',
      buy_again: 'yes',
      verdict_notes: 'Jammy and loud. Brilliant at 0.8.1.',
    });
    expect(res.headers.get('Location')).toBe('/coffees/1?done=verdict-saved');
    const coffee = await db.selectFrom('coffees').selectAll().where('id', '=', 1).executeTakeFirstOrThrow();
    expect(coffee).toMatchObject({ verdictRating: 17, buyAgain: 'yes' });
    const page = await html(await request('/coffees/1'));
    expect(page).toMatch(/<div class="kx-label__verdict"><dt>Verdict<\/dt><dd>8\.5<\/dd><\/div>/);
    expect(page).toContain('Buy again');
    expect(page).toContain('Jammy and loud.');
    const list = await html(await request('/coffees'));
    expect(list).toMatch(/Hambela Natural[\s\S]*?<span class="kx-vh">Rating <\/span>8\.5/);
  });

  it('keeps 10 as the top', async () => {
    const { post } = await setup();
    const res = await post('/coffees/1/verdict', { rating: '10', rating_half: '1' });
    expect(res.status).toBe(422);
    expect(await html(res)).toContain('10 is the top of the scale, so it has no half.');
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
