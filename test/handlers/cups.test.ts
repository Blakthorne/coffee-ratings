import { describe, expect, it } from 'vitest';
import { testApp } from '../support/app.ts';

const html = async (res: Response) =>
  (await res.text())
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"');

async function setup() {
  const t = await testApp();
  t.sqlite.exec(`
    insert into roasters (id, name) values (1, 'North Lantern');
    insert into coffees (id, roaster_id, name, country, process) values (1, 1, 'Hambela Natural', 'ET', 'natural'),
      (2, 1, 'Kiamabara AA', 'KE', 'washed');
    insert into flavors (name, category) values ('blueberry jam', 'fruit');
    insert into coffee_flavors (coffee_id, flavor_id) select 1, id from flavors where name in ('blueberry', 'jasmine', 'cocoa');
    insert into bags (id, coffee_id, roast_date, opened_on) values (1, 1, '2026-11-24', '2026-12-01'), (2, 2, null, null);
    insert into brewers (id, name, family) values (1, 'V60 02', 'pour_over'), (2, 'Cometeer', 'capsule'),
      (3, 'Linea Mini', 'espresso');
    insert into grinders (id, name, grind_kind, grind_bases) values (1, 'K-Ultra', 'dotted', '10,10');`);
  return t;
}

const pourOver = {
  bag: '1',
  brewer: '1',
  grinder: '1',
  grind: '0.8.4',
  dose: '18.0',
  water: '290',
  time: '2:45',
  temp: '201',
  rating: '9',
  extraction: 'balanced',
  flavor: ['blueberry', 'jasmine'],
  flavors_more: 'panela',
  next_time: 'Three clicks finer.',
  drank_on: '2026-12-06',
  drank_time: '15:10',
  back: '/',
};

describe('the cup form', () => {
  it('starts from the family defaults and the roaster notes', async () => {
    const { request } = await setup();
    const page = await html(await request('/cups/new?bag=1'));
    expect(page).toContain('<h1 class="kx-header__title">Log a cup</h1>');
    expect(page).toContain('Hambela Natural');
    expect(page).toContain('Roasted Nov 24');
    expect(page).toContain('value="18.0"');
    expect(page).toContain('value="300"');
    expect(page).toContain('data-format="dotted"');
    expect(page).toContain("The first three are the roaster's notes for this coffee.");
    expect(page).not.toContain('Picked up from');
  });

  it("lights the saved cup's row on the page it lands on, and nothing from elsewhere", async () => {
    const { post, request } = await setup();
    await post('/cups', pourOver);
    const home = await html(await request('/?done=cup-saved&saved=%2Fcups%2F1'));
    expect(home).toContain('data-saved="/cups/1"');
    expect(home).toContain('href="/cups/1"');
    // only a row's own address is passed on: nothing off the site, nothing odd
    for (const saved of [
      'https%3A%2F%2Fevil.example%2Fcups%2F1',
      '%2F%2Fevil.example%2F1',
      '%2Fcups%2F1%22%3E',
    ]) {
      expect(await html(await request(`/?done=cup-saved&saved=${saved}`))).not.toContain('data-saved');
    }
  });

  it('saves a pour-over cup in whole numbers, then lands where it started', async () => {
    const { post, db } = await setup();
    const res = await post('/cups', pourOver);
    // the saved cup's address rides along, so its row on Home is lit while the toast shows
    expect(res.headers.get('Location')).toBe('/?done=cup-saved&saved=%2Fcups%2F1');
    const cup = await db.selectFrom('cups').selectAll().executeTakeFirstOrThrow();
    expect(cup).toMatchObject({
      kind: 'home',
      coffeeId: 1,
      bagId: 1,
      brewerId: 1,
      family: 'pour_over',
      grinderId: 1,
      grindText: '0.8.4',
      grindValue: 84,
      doseDg: 180,
      waterDg: 2900,
      timeS: 165,
      tempDc: 939,
      rating: 18,
      extraction: 'balanced',
      nextTime: 'Three clicks finer.',
      drankTime: '15:10',
    });
    const flavors = await db
      .selectFrom('cupFlavors')
      .innerJoin('flavors', 'flavors.id', 'cupFlavors.flavorId')
      .select('flavors.name')
      .orderBy('flavors.name')
      .execute();
    expect(flavors.map((f) => f.name)).toEqual(['blueberry', 'jasmine', 'panela']);
  });

  it('prefills the next cup of the bag and shows its "next time" note', async () => {
    const { post, request } = await setup();
    await post('/cups', pourOver);
    const page = await html(await request('/cups/new?bag=1'));
    expect(page).toContain('Picked up from your last cup of this bag.');
    expect(page).toContain('value="0.8.4"');
    expect(page).toContain('value="290"');
    expect(page).toContain('value="2:45"');
    expect(page).toContain('<strong>Next time:</strong> Three clicks finer.');
    expect(page).toContain('From your cup on Dec 6.');
    // Rating, notes and flavors are never prefilled.
    expect(page).not.toMatch(/name="rating" value="9" checked/);
  });

  it("carries the bag's verdict on the form and saves it with the cup", async () => {
    const { post, request, db } = await setup();
    const verdict = async () =>
      (await db.selectFrom('bags').select('verdictRating').where('id', '=', 1).executeTakeFirstOrThrow())
        .verdictRating;
    const blank = await html(await request('/cups/new?bag=1'));
    expect(blank).toContain('The bag<small>Verdict so far</small>');
    // No verdict and no cups yet: the stepper is empty and would start from 7.0.
    expect(blank).toMatch(/data-default="7\.0"[\s\S]*?name="bag_verdict" value=""/);
    await post('/cups', { ...pourOver, bag_verdict: '8.5' });
    expect(await verdict()).toBe(17);
    // The next cup starts from the verdict as it was left, and the coffee shows it.
    expect(await html(await request('/cups/new?bag=1'))).toContain('name="bag_verdict" value="8.5"');
    expect(await html(await request('/coffees/1'))).toMatch(/<dt>Verdict<\/dt><dd>8\.5<\/dd>/);
    // Left empty, the verdict stays as it is.
    await post('/cups', { ...pourOver, bag_verdict: '' });
    expect(await verdict()).toBe(17);
    await post('/cups', { ...pourOver, bag_verdict: '9' });
    expect(await verdict()).toBe(18);
  });

  it("says what a bag's verdict can be when it is off the scale", async () => {
    const { post } = await setup();
    for (const bad of ['11', '8.3', 'great']) {
      const res = await post('/cups', { ...pourOver, bag_verdict: bad });
      expect(res.status, bad).toBe(422);
      expect(await html(res)).toContain('Try a number from 1 to 10 in halves, like 8.5.');
    }
  });

  it('labels a grind that came from another coffee', async () => {
    const { post, request } = await setup();
    await post('/cups', pourOver);
    const page = await html(await request('/cups/new?bag=2'));
    expect(page).toContain('From your last cup on the K-Ultra, of Hambela Natural.');
  });

  it('saves only the fields of its family', async () => {
    const { post, db } = await setup();
    const capsule = await post('/cups', {
      ...pourOver,
      brewer: '2',
      drink: 'latte',
      iced: '1',
      water: '150',
    });
    expect(capsule.status).toBe(303);
    const espresso = await post('/cups', {
      ...pourOver,
      brewer: '3',
      dose: '18',
      yield: '36.5',
      time: '28',
      drink: 'cortado',
      milk: 'oat',
    });
    expect(espresso.status).toBe(303);
    const [c1, c2] = await db.selectFrom('cups').selectAll().orderBy('id').execute();
    expect(c1).toMatchObject({
      family: 'capsule',
      doseDg: null,
      grinderId: null,
      grindText: null,
      tempDc: null,
      timeS: null,
      waterDg: 1500,
      drink: 'latte',
      isIced: 1,
    });
    expect(c2).toMatchObject({
      family: 'espresso',
      doseDg: 180,
      yieldDg: 365,
      waterDg: null,
      timeS: 28,
      tempDc: null,
      drink: 'cortado',
      milk: 'oat',
      grindValue: 84,
    });
  });

  it("explains a grind the grinder doesn't have, keeping everything entered", async () => {
    const { post } = await setup();
    const res = await post('/cups', { ...pourOver, grind: '0.84', notes: 'Bright and jammy.' });
    expect(res.status).toBe(422);
    const page = await html(res);
    expect(page).toContain("That isn't a setting on the K-Ultra. Try something like 0.8.4.");
    expect(page).toContain('Bright and jammy.');
    expect(page).toContain('One thing needs a quick look before this cup can be saved.');
  });

  it('keeps 10 as the top of the scale', async () => {
    const { post } = await setup();
    const res = await post('/cups', { ...pourOver, rating: '10', rating_half: '1' });
    expect(res.status).toBe(422);
    expect(await html(res)).toContain('10 is the top of the scale, so it has no half.');
  });

  it('says a weight is too much in the voice of the app', async () => {
    const { post } = await setup();
    const res = await post('/cups', { ...pourOver, dose: '1800' });
    expect(res.status).toBe(422);
    expect(await html(res)).toContain("That's a lot of coffee. Did you mean 18.0?");
  });

  it('saves a cup to rate later and lists it on Home', async () => {
    const { post, request } = await setup();
    await post('/cups', { ...pourOver, rating: '' });
    const home = await html(await request('/'));
    expect(home).toContain('Not rated yet');
  });

  it('starts from a coffee, and asks for a bag when none is open', async () => {
    const { request, sqlite } = await setup();
    const res = await request('/cups/new?coffee=1');
    expect(res.status).toBe(200);
    sqlite.exec("update bags set finished_on = '2026-12-05' where coffee_id = 1");
    const none = await request('/cups/new?coffee=1');
    expect(none.headers.get('Location')).toBe('/coffees/1/bags/new?then=cup');
  });
});

describe('a coffee and its cups', () => {
  it('shows the dial-in history with the best cup marked', async () => {
    const { post, request } = await setup();
    await post('/cups', { ...pourOver, rating: '7', grind: '0.8.4', drank_on: '2026-12-04' });
    await post('/cups', { ...pourOver, rating: '9', grind: '0.8.1', drank_on: '2026-12-06' });
    const page = await html(await request('/coffees/1'));
    expect(page).toContain('V60 02 cups');
    expect(page).toContain('kx-history__row kx-history__row--best');
    expect(page).toContain('<span class="kx-tag kx-tag--strong">Best</span>');
    expect(page).toContain('Next time: Three clicks finer.');
    expect(page).toMatch(/<dt>Best<\/dt><dd>9\.0<\/dd>/);
    expect(page).toMatch(/<dt>Average<\/dt><dd>8\.0<\/dd>/);
  });

  it('shows, edits, brews again and deletes a cup', async () => {
    const { post, request, db } = await setup();
    await post('/cups', pourOver);
    const page = await html(await request('/cups/1'));
    expect(page).toContain('V60 02 · 18 g to 290 g');
    expect(page).toContain('0.8.4 on the K-Ultra');
    expect(page).toContain('Brew again');

    const again = await html(await request('/cups/new?bag=1&brewer=1&from=1'));
    expect(again).toContain('Picked up from your cup on Dec 6.');

    const edited = await post('/cups/1', { ...pourOver, rating: '8', rating_half: '1', back: '/cups/1' });
    expect(edited.headers.get('Location')).toBe('/cups/1?done=cup-updated&saved=%2Fcups%2F1');
    expect((await db.selectFrom('cups').select('rating').executeTakeFirstOrThrow()).rating).toBe(17);

    const del = await post('/cups/1/delete', {});
    expect(del.headers.get('Location')).toBe('/coffees/1?done=cup-deleted');
    expect(await db.selectFrom('cups').selectAll().execute()).toHaveLength(0);
  });
});

describe('a drink or milk on Other', () => {
  const field = (list: string, label: string) =>
    new RegExp(
      `<div class="kx-field" data-show-if="${list}=other"( hidden="")?><label[^>]*>${label}</label>`,
    );
  const espresso = {
    ...pourOver,
    brewer: '3',
    dose: '18',
    yield: '36',
    time: '28',
    drink: 'other',
    drink_other: 'Gibraltar',
    milk: 'other',
    milk_other: 'Coconut',
  };

  it('asks which drink and which milk only once Other is chosen', async () => {
    const { request } = await setup();
    const page = await html(await request('/cups/new?bag=1&brewer=3'));
    expect(page.match(field('drink', 'Which drink\\?'))?.[1]).toBe(' hidden=""');
    expect(page.match(field('milk', 'Which milk\\?'))?.[1]).toBe(' hidden=""');
    expect(page).toContain('placeholder="Gibraltar, cortadito"');
    expect(page).toContain('placeholder="Coconut, macadamia"');
  });

  it('saves the names typed for Other, shows them, and picks them up for the next cup', async () => {
    const { post, request, db } = await setup();
    expect((await post('/cups', espresso)).status).toBe(303);
    const cup = await db.selectFrom('cups').selectAll().executeTakeFirstOrThrow();
    expect(cup).toMatchObject({
      drink: 'other',
      drinkOther: 'Gibraltar',
      milk: 'other',
      milkOther: 'Coconut',
    });
    const page = await html(await request('/cups/1'));
    expect(page).toContain('<h1 class="kx-header__title">Gibraltar</h1>');
    expect(page).toMatch(/<dt>Drink<\/dt>\s*<dd>Gibraltar<\/dd>/);
    expect(page).toMatch(/<dt>Milk<\/dt>\s*<dd>Coconut<\/dd>/);
    expect(await html(await request('/'))).toContain('Gibraltar');
    const next = await html(await request('/cups/new?bag=1&brewer=3'));
    expect(next.match(field('drink', 'Which drink\\?'))?.[1]).toBeUndefined();
    expect(next).toContain('value="Gibraltar"');
    expect(next).toContain('value="Coconut"');
  });

  it('drops a name typed while the list is not on Other', async () => {
    const { post, db } = await setup();
    const res = await post('/cups', {
      ...espresso,
      drink: 'cortado',
      milk: 'oat',
      milk_other: 'x'.repeat(81),
    });
    expect(res.status).toBe(303);
    const cup = await db.selectFrom('cups').selectAll().executeTakeFirstOrThrow();
    expect(cup).toMatchObject({ drink: 'cortado', drinkOther: null, milk: 'oat', milkOther: null });
  });

  it('keeps a name short, kindly', async () => {
    const { post } = await setup();
    const res = await post('/cups', { ...espresso, drink_other: 'x'.repeat(81) });
    expect(res.status).toBe(422);
    expect(await html(res)).toContain("That's a little long. Keep it under 80 characters.");
  });

  it("shows a capsule cup's drink by its name in the dial-in history", async () => {
    const { post, request } = await setup();
    await post('/cups', { ...pourOver, brewer: '2', water: '150', drink: 'other', drink_other: 'Cortadito' });
    const page = await html(await request('/coffees/1'));
    expect(page).toContain('Cometeer cups');
    expect(page).toContain('<span class="kx-vh">Drink </span>Cortadito');
  });

  it('names a café drink and milk, and orders them again', async () => {
    const { post, request, db } = await setup();
    const form = await html(await request('/cups/new?at=cafe'));
    expect(form.match(field('drink', 'Which drink\\?'))?.[1]).toBe(' hidden=""');
    expect(form.match(field('milk', 'Which milk\\?'))?.[1]).toBe(' hidden=""');
    await post('/cups/cafe', {
      new_place: 'Corner Counter',
      drink: 'other',
      drink_other: 'Cortadito',
      milk: 'other',
      milk_other: 'Macadamia',
      drank_on: '2026-12-06',
    });
    const cup = await db.selectFrom('cups').selectAll().executeTakeFirstOrThrow();
    expect(cup).toMatchObject({ drinkOther: 'Cortadito', milkOther: 'Macadamia' });
    expect(await html(await request('/cups/1'))).toContain('<h1 class="kx-header__title">Cortadito</h1>');
    expect(await html(await request('/places/1'))).toContain('Cortadito');
    const again = await html(await request('/cups/new?at=cafe&place=1&from=1'));
    expect(again).toContain('value="Cortadito"');
    expect(again).toContain('value="Macadamia"');
    await post('/cups/1', { place: '1', drink: 'latte', drink_other: 'Cortadito', drank_on: '2026-12-06' });
    expect(await db.selectFrom('cups').select(['drink', 'drinkOther']).executeTakeFirstOrThrow()).toEqual({
      drink: 'latte',
      drinkOther: null,
    });
  });
});
