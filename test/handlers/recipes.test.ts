import { describe, expect, it } from 'vitest';
import { testApp } from '../support/app.ts';

const html = async (res: Response) => (await res.text()).replace(/&#39;/g, "'").replace(/&quot;/g, '"');

async function setup() {
  const t = await testApp();
  t.sqlite.exec(`
    insert into roasters (id, name) values (1, 'North Lantern');
    insert into coffees (id, roaster_id, name) values (1, 1, 'Hambela Natural'), (2, 1, 'Kiamabara AA');
    insert into bags (id, coffee_id) values (1, 1), (2, 2);
    insert into brewers (id, name, family) values (1, 'V60 02', 'pour_over'), (2, 'Linea Mini', 'espresso');
    insert into grinders (id, name, grind_kind, grind_bases) values (1, 'K-Ultra', 'dotted', '10,10');
    insert into cups (kind, drank_on, coffee_id, bag_id, brewer_id, family, grinder_id, grind_text, grind_value,
      dose_dg, water_dg, time_s, temp_dc, rating)
      values ('home', '2026-12-04', 1, 1, 1, 'pour_over', 1, '0.8.1', 81, 150, 2500, 210, 1000, 19);`);
  return t;
}

describe('recipes', () => {
  it('shows the blank label before the first recipe', async () => {
    const { request } = await setup();
    expect(await html(await request('/recipes'))).toContain('Your best brew goes here');
  });

  it('saves a cup as a recipe, with its numbers', async () => {
    const { request, post, db } = await setup();
    const form = await html(await request('/recipes/new?from=1'));
    expect(form).toContain('Save as a recipe');
    expect(form).toContain('value="15.0"');
    expect(form).toContain('value="0.8.1"');
    const res = await post('/recipes?family=pour_over', {
      name: 'Hoffmann 1-cup V60',
      brewer: '1',
      grinder: '1',
      grind: '0.8.1',
      dose: '15.0',
      water: '250',
      time: '3:30',
      temp: '212',
      back: '/cups/1',
    });
    expect(res.headers.get('Location')).toBe('/cups/1?done=recipe-saved');
    const r = await db.selectFrom('recipes').selectAll().executeTakeFirstOrThrow();
    expect(r).toMatchObject({
      name: 'Hoffmann 1-cup V60',
      family: 'pour_over',
      brewerId: 1,
      grindText: '0.8.1',
      doseDg: 150,
      waterDg: 2500,
      timeS: 210,
      yieldDg: null,
    });
    expect(await html(await request('/recipes'))).toContain('Hoffmann 1-cup V60');
  });

  it('starts the first cup of a new bag from a recipe', async () => {
    const { post, request, db } = await setup();
    await post('/recipes?family=pour_over', {
      name: 'Hoffmann 1-cup V60',
      brewer: '1',
      grinder: '1',
      grind: '0.7.5',
      dose: '15.0',
      water: '250',
    });
    const plain = await html(await request('/cups/new?bag=2'));
    expect(plain).toContain('<span class="kx-picker__label">Recipe</span>');
    const page = await html(await request('/cups/new?bag=2&recipe=1'));
    expect(page).toContain('Picked up from Hoffmann 1-cup V60.');
    expect(page).toContain('value="0.7.5"');
    expect(page).toContain('value="250"');
    await post('/cups', {
      bag: '2',
      brewer: '1',
      grinder: '1',
      recipe: '1',
      grind: '0.7.5',
      dose: '15.0',
      water: '250',
      drank_on: '2026-12-06',
    });
    const cup = await db.selectFrom('cups').selectAll().where('bagId', '=', 2).executeTakeFirstOrThrow();
    expect(cup.recipeId).toBe(1);
  });

  it("offers only the brew family's recipes", async () => {
    const { post, request } = await setup();
    await post('/recipes?family=espresso', { name: 'Turbo shot', brewer: '2', dose: '18.0', yield: '45' });
    const page = await html(await request('/cups/new?bag=2&brewer=1'));
    expect(page).not.toContain('Turbo shot');
  });

  it('refuses a duplicate name and edits and deletes', async () => {
    const { post, db } = await setup();
    await post('/recipes?family=pour_over', { name: 'Daily', dose: '18' });
    const dup = await post('/recipes?family=pour_over', { name: 'daily', dose: '18' });
    expect(dup.status).toBe(422);
    expect(await html(dup)).toContain('You already have a recipe by that name.');
    await post('/recipes/1', { name: 'Daily driver', dose: '17.5' });
    expect(await db.selectFrom('recipes').select(['name', 'doseDg']).executeTakeFirstOrThrow()).toEqual({
      name: 'Daily driver',
      doseDg: 175,
    });
    const del = await post('/recipes/1/delete', {});
    expect(del.headers.get('Location')).toBe('/recipes?done=recipe-deleted');
  });
});
