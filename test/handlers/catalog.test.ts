import { describe, expect, it } from 'vitest';
import { testApp } from '../support/app.ts';

const html = async (res: Response) => (await res.text()).replace(/&#39;/g, "'").replace(/&amp;/g, '&');

describe('gear', () => {
  it('adds a brewer and lists it', async () => {
    const { post, request } = await testApp();
    const res = await post('/gear/brewers', { name: 'V60 02', family: 'pour_over', is_active: '1' });
    expect(res.headers.get('Location')).toBe('/gear?done=brewer-saved');
    const page = await html(await request('/gear'));
    expect(page).toContain('V60 02');
    expect(page).toContain('Pour-over');
  });

  it('asks for a name and a kind, kindly, keeping what was typed', async () => {
    const { post } = await testApp();
    const res = await post('/gear/brewers', { name: '', family: '', notes: 'my notes' });
    expect(res.status).toBe(422);
    const page = await html(res);
    expect(page).toContain('Give this brewer a name, like V60 02.');
    expect(page).toContain('Choose the kind of brewer it is.');
    expect(page).toContain('my notes');
    expect(page).toContain('Two things need a quick look');
  });

  it('refuses a second brewer with the same name', async () => {
    const { post } = await testApp();
    await post('/gear/brewers', { name: 'AeroPress', family: 'immersion' });
    const res = await post('/gear/brewers', { name: 'aeropress', family: 'immersion' });
    expect(res.status).toBe(422);
    expect(await html(res)).toContain('You already have a brewer by that name.');
  });

  it('adds a dotted grinder and a half-step grinder', async () => {
    const { post, db } = await testApp();
    await post('/gear/grinders', { name: 'K-Ultra', grind_kind: 'dotted', bases: '10, 10', is_active: '1' });
    await post('/gear/grinders', { name: 'Ode', grind_kind: 'number', step: '0,5', is_active: '1' });
    const rows = await db.selectFrom('grinders').selectAll().orderBy('name').execute();
    expect(rows.map((g) => [g.name, g.grindKind, g.grindBases, g.grindStepMilli])).toEqual([
      ['K-Ultra', 'dotted', '10,10', null],
      ['Ode', 'number', null, 500],
    ]);
  });

  it('explains notation it cannot read', async () => {
    const { post } = await testApp();
    const res = await post('/gear/grinders', { name: 'Odd', grind_kind: 'dotted', bases: 'ten' });
    expect(res.status).toBe(422);
    expect(await html(res)).toContain('Try something like 10,10');
  });

  it("won't change a grinder's notation once cups use it", async () => {
    const { post, sqlite } = await testApp();
    await post('/gear/grinders', { name: 'K-Ultra', grind_kind: 'dotted', bases: '10,10' });
    sqlite.exec(`
      insert into roasters (id, name) values (1, 'R');
      insert into coffees (id, roaster_id, name) values (1, 1, 'C');
      insert into bags (id, coffee_id) values (1, 1);
      insert into brewers (id, name, family) values (1, 'V60', 'pour_over');
      insert into cups (kind, drank_on, coffee_id, bag_id, brewer_id, family, grinder_id, grind_text, grind_value)
        values ('home', '2026-12-06', 1, 1, 1, 'pour_over', 1, '0.8.1', 81);`);
    const res = await post('/gear/grinders/1', { name: 'K-Ultra', grind_kind: 'dotted', bases: '10,3' });
    expect(res.status).toBe(422);
    expect(await html(res)).toContain("can't change. Add it as a new grinder instead.");
  });
});

describe('coffees', () => {
  it('shows the blank label before the first coffee', async () => {
    const { request } = await testApp();
    expect(await html(await request('/coffees'))).toContain('Your first bag goes here');
  });

  it('adds a coffee and its first bag in one form', async () => {
    const { post, db, request } = await testApp();
    const res = await post('/coffees', {
      roaster: 'North Lantern Roasters',
      name: 'Hambela Natural',
      comes_as: 'beans',
      country: 'ET',
      process: 'natural',
      notes: 'Blueberry, jasmine · cocoa',
      roast_date: '2026-11-24',
      size: '250',
      price: '21.50',
      opened: '1',
    });
    expect(res.status).toBe(303);
    const location = res.headers.get('Location') ?? '';
    expect(location).toMatch(/^\/coffees\/\d+\?done=coffee-added$/);
    const bag = await db.selectFrom('bags').selectAll().executeTakeFirstOrThrow();
    expect(bag).toMatchObject({
      roastDate: '2026-11-24',
      sizeG: 250,
      priceCents: 2150,
      priceCurrency: 'USD',
      openedOn: '2026-12-06',
    });
    const page = await html(await request(location));
    expect(page).toContain('<h1 class="kx-label__name">Hambela Natural</h1>');
    expect(page).toContain('Ethiopia · Natural');
    expect(page).toContain('blueberry · cocoa · jasmine');
    expect(page).toContain('Roasted Nov 24');
    expect(page).toContain('No cups of this one yet.');
    expect(page).toContain('Coffee added.');
  });

  it('goes straight to logging a cup when added from Log', async () => {
    const { post } = await testApp();
    const res = await post('/coffees?then=cup', { roaster: 'R', name: 'C', comes_as: 'beans' });
    expect(res.headers.get('Location')).toMatch(/^\/cups\/new\?bag=\d+$/);
  });

  it('counts capsules for a sleeve and skips the bag for want-to-try', async () => {
    const { post, db } = await testApp();
    await post('/coffees', { roaster: 'Cometeer', name: 'Gold Box', comes_as: 'capsule', size: '8' });
    await post('/coffees', { roaster: 'R', name: 'Someday', comes_as: 'beans', want_to_try: '1' });
    const bags = await db.selectFrom('bags').selectAll().execute();
    expect(bags).toHaveLength(1);
    expect(bags[0]).toMatchObject({ sizeG: null, unitCount: 8 });
  });

  it('adds a new bag when a coffee you have comes again', async () => {
    const { post, request, db } = await testApp();
    await post('/coffees', { roaster: 'North Lantern', name: 'Hambela', country: 'ET' });
    const res = await post('/coffees', {
      roaster: 'north lantern',
      name: 'hambela',
      country: 'KE',
      process: 'natural',
      notes: 'blueberry, jasmine',
      roast_date: '2026-12-03',
      size: '250',
    });
    // One coffee, two bags, and the new bag is the one lit on the coffee's page.
    expect(res.headers.get('Location')).toBe('/coffees/1?done=coffee-again&saved=%2Fbags%2F2');
    const coffees = await db.selectFrom('coffees').selectAll().execute();
    expect(coffees).toHaveLength(1);
    // What the coffee already said stays; what it was missing is filled in.
    expect(coffees[0]).toMatchObject({ name: 'Hambela', country: 'ET', process: 'natural' });
    const bags = await db.selectFrom('bags').selectAll().orderBy('id').execute();
    expect(bags.map((b) => [b.coffeeId, b.roastDate, b.sizeG])).toEqual([
      [1, null, null],
      [1, '2026-12-03', 250],
    ]);
    const page = await html(await request(res.headers.get('Location') ?? ''));
    expect(page).toContain("You've had this one before. New bag added.");
    expect(page).toContain('data-saved="/bags/2"');
    expect(page).toContain('blueberry');
  });

  it('goes straight to a cup of the new bag when logging a coffee you have', async () => {
    const { post } = await testApp();
    await post('/coffees', { roaster: 'North Lantern', name: 'Hambela' });
    const res = await post('/coffees?then=cup', { roaster: 'North Lantern', name: 'Hambela' });
    expect(res.headers.get('Location')).toBe('/cups/new?bag=2');
  });

  it('says so when a coffee you have is put on the want-to-try list again', async () => {
    const { post, db } = await testApp();
    await post('/coffees', { roaster: 'North Lantern', name: 'Hambela' });
    const res = await post('/coffees', { roaster: 'north lantern', name: 'hambela', want_to_try: '1' });
    expect(res.status).toBe(422);
    expect(await html(res)).toContain('You already have hambela from north lantern.');
    expect(await db.selectFrom('bags').selectAll().execute()).toHaveLength(1);
  });

  it('asks for a photo of the bag first', async () => {
    const { request } = await testApp();
    const page = await html(await request('/coffees/new'));
    expect(page).toContain('Snap the bag first.');
    expect(page.indexOf('data-photo-upload')).toBeGreaterThan(0);
    expect(page.indexOf('data-photo-upload')).toBeLessThan(page.indexOf('for="f-roaster"'));
  });

  it('opens the add form, not a coffee called "new"', async () => {
    const { request } = await testApp();
    const res = await request('/coffees/new');
    expect(res.status).toBe(200);
    expect(await html(res)).toContain('Add a coffee');
  });

  it('edits every detail, with varieties and notes as tags', async () => {
    const { post, db, request } = await testApp();
    await post('/coffees', { roaster: 'R', name: 'Kiamabara AA' });
    const res = await post('/coffees/1', {
      roaster: 'Tidewater',
      name: 'Kiamabara AA',
      comes_as: 'beans',
      country: 'KE',
      region: 'Nyeri',
      varieties: 'SL28, sl34, Batian',
      process: 'washed',
      altitude_min: '1700',
      altitude_max: '1800',
      roast_level: 'light',
      roast_for: 'filter',
      caffeine: 'regular',
      notes: 'blackcurrant',
    });
    expect(res.headers.get('Location')).toBe('/coffees/1?done=coffee-updated');
    const coffee = await db.selectFrom('coffees').selectAll().executeTakeFirstOrThrow();
    expect(coffee).toMatchObject({ country: 'KE', region: 'Nyeri', altitudeMinM: 1700, roastLevel: 'light' });
    const page = await html(await request('/coffees/1'));
    expect(page).toContain('Batian, SL28, SL34');
    expect(page).toContain('1,700 to 1,800 m');
    expect(page).toContain('Light, for filter');
    expect(page).toContain('Tidewater');
  });

  it('checks the altitude range reads low to high', async () => {
    const { post } = await testApp();
    await post('/coffees', { roaster: 'R', name: 'C' });
    const res = await post('/coffees/1', {
      roaster: 'R',
      name: 'C',
      altitude_min: '2000',
      altitude_max: '1800',
    });
    expect(res.status).toBe(422);
    expect(await html(res)).toContain('The top of the range should be the higher number.');
  });

  it('deletes a coffee with no cups', async () => {
    const { post, db } = await testApp();
    await post('/coffees', { roaster: 'R', name: 'C' });
    const res = await post('/coffees/1/delete', {});
    expect(res.headers.get('Location')).toBe('/coffees?done=coffee-deleted');
    expect(await db.selectFrom('coffees').selectAll().execute()).toHaveLength(0);
  });
});

describe('a process on Other', () => {
  const otherField =
    /<div class="kx-field" data-show-if="process=other"( hidden="")?><label[^>]*>Which process\?<\/label>/;

  it('asks which process only once Other is chosen, and stacks the selects', async () => {
    const { request } = await testApp();
    const page = await html(await request('/coffees/new'));
    expect(page.match(otherField)?.[1]).toBe(' hidden=""');
    expect(page).toContain('placeholder="Lactic, double fermented"');
    expect(page).toContain(
      '<div class="kx-field"><label class="kx-field__label" for="f-process">Process</label>',
    );
  });

  it('saves the name typed for Other and shows it wherever Other would be', async () => {
    const { post, request, db } = await testApp();
    const res = await post('/coffees', {
      roaster: 'North Lantern',
      name: 'Finca Lactica',
      country: 'CO',
      process: 'other',
      process_other: '  Lactic ',
    });
    expect(res.status).toBe(303);
    const coffee = await db.selectFrom('coffees').selectAll().executeTakeFirstOrThrow();
    expect(coffee).toMatchObject({ process: 'other', processOther: 'Lactic' });
    expect(await html(await request('/coffees/1'))).toContain('Colombia · Lactic');
    expect(await html(await request('/coffees'))).toContain('North Lantern · Colombia · Lactic');
    expect(await html(await request('/coffees?q=lactic'))).toContain('Finca Lactica');
    const edit = await html(await request('/coffees/1/edit'));
    expect(edit.match(otherField)?.[1]).toBeUndefined();
    expect(edit).toContain('value="Lactic"');
  });

  it('stays Other when no name is typed', async () => {
    const { post, request, db } = await testApp();
    await post('/coffees', { roaster: 'R', name: 'C', country: 'CO', process: 'other', process_other: '' });
    expect((await db.selectFrom('coffees').selectAll().executeTakeFirstOrThrow()).processOther).toBeNull();
    expect(await html(await request('/coffees/1'))).toContain('Colombia · Other');
  });

  it('drops the name once the process is not Other, even one too long to keep', async () => {
    const { post, request, db } = await testApp();
    await post('/coffees', { roaster: 'R', name: 'C', process: 'other', process_other: 'Lactic' });
    const res = await post('/coffees/1', {
      roaster: 'R',
      name: 'C',
      country: 'CO',
      process: 'washed',
      process_other: 'x'.repeat(81),
    });
    expect(res.status).toBe(303);
    expect((await db.selectFrom('coffees').selectAll().executeTakeFirstOrThrow()).processOther).toBeNull();
    expect(await html(await request('/coffees/1'))).toContain('Colombia · Washed');
  });

  it('keeps the name short, kindly', async () => {
    const { post } = await testApp();
    const res = await post('/coffees', {
      roaster: 'R',
      name: 'C',
      process: 'other',
      process_other: 'x'.repeat(81),
    });
    expect(res.status).toBe(422);
    const page = await html(res);
    expect(page).toContain("That's a little long. Keep it under 80 characters.");
    expect(page.match(otherField)?.[1]).toBeUndefined();
  });
});

describe('bags', () => {
  it('adds, finishes and lists bags on the coffee page', async () => {
    const { post, request, db } = await testApp();
    await post('/coffees', { roaster: 'R', name: 'C', size: '250' });
    const res = await post('/coffees/1/bags', { roast_date: '2026-12-01', size: '340', price: '19' });
    expect(res.headers.get('Location')).toBe('/bags/2?done=bag-added');
    const fin = await post('/bags/1/finish', {});
    expect(fin.headers.get('Location')).toBe('/bags/1/verdict?back=%2Fcoffees%2F1&done=bag-finished');
    const first = await db.selectFrom('bags').selectAll().where('id', '=', 1).executeTakeFirstOrThrow();
    expect(first.finishedOn).toBe('2026-12-06');
    const page = await html(await request('/coffees/1'));
    expect(page).toContain('Roasted Dec 1');
    expect(page).toContain('Finished today');
  });

  it('refuses a bag finished before it was opened', async () => {
    const { post } = await testApp();
    await post('/coffees', { roaster: 'R', name: 'C' });
    const res = await post('/bags/1', { opened_on: '2026-12-05', finished_on: '2026-12-01' });
    expect(res.status).toBe(422);
    expect(await html(res)).toContain('It was finished before it was opened.');
  });
});

describe('roasters and settings', () => {
  it("edits a roaster's details", async () => {
    const { post, db } = await testApp();
    await post('/coffees', { roaster: 'R', name: 'C' });
    const res = await post('/roasters/1', {
      name: 'Tidewater Coffee',
      city: 'Portland',
      country: 'US',
      website: 'tidewater.example',
    });
    expect(res.headers.get('Location')).toBe('/coffees/1?done=roaster-saved');
    const r = await db.selectFrom('roasters').selectAll().executeTakeFirstOrThrow();
    expect(r).toMatchObject({
      name: 'Tidewater Coffee',
      country: 'US',
      website: 'https://tidewater.example/',
    });
  });

  it('changes units', async () => {
    const { post, db } = await testApp();
    await post('/settings/units', { temperature_unit: 'C', currency: 'EUR', time_zone: 'Europe/Lisbon' });
    const s = await db.selectFrom('settings').selectAll().executeTakeFirstOrThrow();
    expect(s).toMatchObject({ temperatureUnit: 'C', currency: 'EUR', timeZone: 'Europe/Lisbon' });
  });

  it('changes the password and signs out other devices', async () => {
    const { post, db } = await testApp();
    await db
      .insertInto('sessions')
      .values({ tokenHash: 'b'.repeat(64), expiresAt: '2027-12-06T00:00:00.000Z' })
      .execute();
    const res = await post('/settings/password', {
      current: 'correct horse battery',
      password: 'a brand new password',
      again: 'a brand new password',
    });
    expect(res.headers.get('Location')).toBe('/settings?done=password-changed');
    expect(await db.selectFrom('sessions').selectAll().execute()).toHaveLength(1);
  });
});
