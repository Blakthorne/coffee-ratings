import { describe, expect, it } from 'vitest';
import { testApp } from '../support/app.ts';

const html = async (res: Response) => (await res.text()).replace(/&#39;/g, "'");
const section = (page: string, title: string) => {
  const start = page.indexOf(`>${title}</h2>`);
  if (start < 0) return '';
  const end = page.indexOf('</section>', start);
  return page.slice(start, end);
};

describe('insights', () => {
  it('waits for enough cups', async () => {
    const { request } = await testApp();
    expect(await html(await request('/insights'))).toContain('Your taste will show up here');
  });

  it('counts each coffee once for coffee traits, and each cup for brew family and flavor', async () => {
    const { request, sqlite } = await testApp();
    sqlite.exec(`
      insert into roasters (id, name) values (1, 'North Lantern'), (2, 'Tidewater');
      insert into coffees (id, roaster_id, name, country, process) values
        (1, 1, 'Loved', 'ET', 'natural'), (2, 1, 'Meh', 'ET', 'washed'), (3, 2, 'Kenyan', 'KE', 'washed');
      insert into bags (id, coffee_id) values (1, 1), (2, 2), (3, 3);
      insert into brewers (id, name, family) values (1, 'V60', 'pour_over');
      insert into flavors (id, name, category) values (900, 'jam', 'fruit');`);
    const cup = (coffee: number, rating: number) =>
      sqlite
        .prepare(
          "insert into cups (kind, drank_on, coffee_id, bag_id, brewer_id, family, rating) values ('home', '2026-12-01', ?, ?, 1, 'pour_over', ?)",
        )
        .run(coffee, coffee, rating).lastInsertRowid;
    // Ten 10.0 cups of one Ethiopian, one 5.0 cup of the other: each coffee counts once.
    for (let i = 0; i < 10; i += 1) sqlite.prepare('insert into cup_flavors values (?, 900)').run(cup(1, 20));
    cup(2, 10);
    cup(3, 16);
    cup(3, 16);
    const page = await html(await request('/insights'));
    const origin = section(page, 'By origin');
    expect(origin).toContain('Ethiopia');
    expect(origin).toContain('11 cups');
    expect(origin).toMatch(/Average <\/span>7\.5/);
    expect(origin).not.toContain('Kenya');
    expect(origin).toContain('--kx-bar: 75%');
    const family = section(page, 'By brew family');
    expect(family).toContain('Pour-over');
    expect(family).toContain('13 cups');
    const flavor = section(page, 'By flavor');
    expect(flavor).toContain('jam');
    expect(flavor).toMatch(/Average <\/span>10\.0/);
    const favorites = section(page, 'Your favorites');
    expect(favorites.indexOf('Loved')).toBeLessThan(favorites.indexOf('Kenyan'));
    expect(page).toContain('Groups with fewer than three cups are left out.');
  });

  it('lets a verdict speak for its coffee', async () => {
    const { request, sqlite } = await testApp();
    sqlite.exec(`
      insert into roasters (id, name) values (1, 'R');
      insert into coffees (id, roaster_id, name, country, verdict_rating) values (1, 1, 'C', 'CO', 18);
      insert into bags (id, coffee_id) values (1, 1);
      insert into brewers (id, name, family) values (1, 'V60', 'pour_over');
      insert into cups (kind, drank_on, coffee_id, bag_id, brewer_id, family, rating) values
        ('home', '2026-12-01', 1, 1, 1, 'pour_over', 10), ('home', '2026-12-02', 1, 1, 1, 'pour_over', 10),
        ('home', '2026-12-03', 1, 1, 1, 'pour_over', 10);`);
    const origin = section(await html(await request('/insights')), 'By origin');
    expect(origin).toContain('Colombia');
    expect(origin).toMatch(/Average <\/span>9\.0/);
  });

  it('groups a process on Other by the name typed for it', async () => {
    const { request, sqlite } = await testApp();
    sqlite.exec(`
      insert into roasters (id, name) values (1, 'R');
      insert into coffees (id, roaster_id, name, process, process_other, verdict_rating) values
        (1, 1, 'Lactic one', 'other', 'Lactic', 18), (2, 1, 'Lactic two', 'other', 'Lactic', 16),
        (3, 1, 'Mystery', 'other', null, 12);
      insert into bags (id, coffee_id) values (1, 1), (2, 2), (3, 3);
      insert into brewers (id, name, family) values (1, 'V60', 'pour_over');
      insert into cups (kind, drank_on, coffee_id, bag_id, brewer_id, family, rating) values
        ('home', '2026-12-01', 1, 1, 1, 'pour_over', 18), ('home', '2026-12-02', 1, 1, 1, 'pour_over', 18),
        ('home', '2026-12-03', 2, 2, 1, 'pour_over', 16), ('home', '2026-12-04', 3, 3, 1, 'pour_over', 12),
        ('home', '2026-12-05', 3, 3, 1, 'pour_over', 12), ('home', '2026-12-06', 3, 3, 1, 'pour_over', 12);`);
    const page = await html(await request('/insights'));
    const process = section(page, 'By process');
    expect(process).toContain('href="/coffees?q=Lactic"');
    expect(process).toContain('3 cups');
    expect(process).toMatch(/Average <\/span>8\.5/);
    expect(process).toContain('>Other<');
    expect(section(page, 'Your favorites')).toContain('R · Lactic');
  });
});
