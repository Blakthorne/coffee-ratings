// Someone new, with little gear or none: the way to a first cup, a drip machine, and the
// switch that decides whether the cup form asks for weights and times.
import { describe, expect, it } from 'vitest';
import { testApp, words } from '../support/app.ts';

type App = Awaited<ReturnType<typeof testApp>>;

/** The labels of a form's rows, in order, leaving out the ones hidden until Other is chosen. */
const rows = (html: string) =>
  [
    ...html
      .replace(/<dialog[\s\S]*?<\/dialog>/g, '')
      .replace(/<div class="kx-field"[^>]*\shidden[\s\S]*?<\/div>/g, '')
      .matchAll(/class="kx-(?:field__label|picker__label|switch__label|rating__label)"[^>]*>([^<]*)/g),
  ].map((m) => m[1]);
const NUMBERS = ['Dose', 'Water', 'Yield', 'Time', 'Steep time', 'Shot time', 'Temperature'];
const numbersOn = (html: string) => rows(html).filter((r) => NUMBERS.includes(r ?? ''));

const setting = (t: App) => t.sqlite.prepare('select weights_and_times from settings').pluck().get();

/** A brewer of each family, and one open bag. */
function stock(t: App) {
  t.sqlite.exec(`
    insert into roasters (id, name) values (1, 'Folgers');
    insert into coffees (id, roaster_id, name) values (1, 1, 'Classic Roast');
    insert into bags (id, coffee_id, opened_on) values (1, 1, '2026-12-01');
    insert into brewers (id, name, family) values (1, 'Mr. Coffee', 'drip'), (2, 'French press', 'immersion'),
      (3, 'V60', 'pour_over'), (4, 'Bambino', 'espresso'), (5, 'Nespresso', 'capsule');`);
}
const cup = { bag: '1', drank_on: '2026-12-06', drank_time: '08:00', back: '/' };

describe('home on day one', () => {
  it('asks for a first cup, not for gear', async () => {
    const { request } = await testApp({ newcomer: true });
    const page = await words(await request('/'));
    expect(page).toContain('Your first cup goes here');
    expect(page).toContain('href="/log" data-sheet-open="log-sheet"');
    expect(page).not.toContain('Add your gear');
  });

  it('becomes the diary with the first cup of any kind, a café one included', async () => {
    const { post, request } = await testApp({ newcomer: true });
    await post('/cups/cafe', {
      new_place: 'Corner Counter',
      drink: 'latte',
      rating: '7',
      drank_on: '2026-12-06',
    });
    const page = await words(await request('/'));
    expect(page).not.toContain('Your first cup goes here');
    expect(page).toContain('Recent cups');
    expect(page).toContain('Latte');
  });

  it('keeps an open bag in reach before any cup of it', async () => {
    const t = await testApp();
    stock(t);
    const page = await words(await t.request('/'));
    expect(page).toContain('Your first cup goes here');
    expect(page).toContain('href="/cups/new?bag=1"');
  });
});

describe('what Log offers', () => {
  it('is home or a café until there has been a bag', async () => {
    const t = await testApp({ newcomer: true });
    const first = await words(await t.request('/log'));
    expect(first).toContain('href="/gear/brewers/new?then=cup"');
    expect(first).toContain('Something at home');
    expect(first).toContain('Something at a café');
    expect(first).not.toContain('A new coffee');
    t.sqlite.exec("insert into brewers (name, family) values ('Mr. Coffee', 'drip')");
    expect(await words(await t.request('/log'))).toContain('href="/coffees/new?then=cup"');
  });

  it('is the bags, a café or a new coffee from then on, even with every bag finished', async () => {
    const t = await testApp();
    stock(t);
    t.sqlite.exec("update bags set finished_on = '2026-12-05'");
    const page = await words(await t.request('/log'));
    expect(page).toContain('A new coffee');
    expect(page).not.toContain('Something at home');
  });
});

describe('the way to a first cup at home', () => {
  it('goes from the brewer to the coffee to the cup', async () => {
    const t = await testApp({ newcomer: true });
    const ask = await words(await t.request('/gear/brewers/new?then=cup'));
    expect(ask).toContain('First, what do you make your coffee with?');
    expect(ask).toContain('Save and add your coffee');
    expect(ask).toContain('action="/gear/brewers?then=cup"');
    expect(ask).toContain('Immersion (French press, AeroPress)');
    expect(rows(ask)).toEqual(['Name', 'Kind', 'Weights and times']);

    const brewer = { name: 'Mr. Coffee', family: 'drip', is_active: '1', asked_weights: '1' };
    const saved = await t.post('/gear/brewers?then=cup', brewer);
    expect(saved.headers.get('Location')).toBe('/coffees/new?then=cup');
    const coffee = await t.post('/coffees?then=cup', { roaster: 'Folgers', name: 'Classic Roast' });
    expect(coffee.headers.get('Location')).toBe('/cups/new?bag=1');
    const form = await words(await t.request('/cups/new?bag=1'));
    expect(rows(form).slice(0, 4)).toEqual(['Brewer', 'Milk', 'Iced', 'Rating']);
  });

  it('comes back to the bag in hand when only the brewer was missing', async () => {
    const t = await testApp();
    stock(t);
    t.sqlite.exec('delete from brewers');
    expect(await words(await t.request('/cups/new?bag=1'))).toContain(
      'href="/gear/brewers/new?then=cup&amp;bag=1"',
    );
    const ask = await words(await t.request('/gear/brewers/new?then=cup&bag=1'));
    expect(ask).toContain('Save and log a cup');
    const res = await t.post('/gear/brewers?then=cup&bag=1', { name: 'V60', family: 'pour_over' });
    expect(res.headers.get('Location')).toBe('/cups/new?bag=1');
  });

  it('stays on the way when the form needs another look', async () => {
    const t = await testApp({ newcomer: true });
    const fields = { name: '', family: 'drip', asked_weights: '1', weights_and_times: '1' };
    const res = await t.post('/gear/brewers?then=cup', fields);
    expect(res.status).toBe(422);
    const page = await words(res);
    expect(page).toContain('action="/gear/brewers?then=cup"');
    expect(page).toMatch(/name="weights_and_times" value="1" checked/);
    expect(setting(t)).toBe(0);
  });
});

describe('weights and times', () => {
  it('is asked with the first brewer only, and starts as the diary has it', async () => {
    const t = await testApp({ newcomer: true });
    const first = await words(await t.request('/gear/brewers/new'));
    expect(first).toContain('Weights and times');
    expect(first).not.toMatch(/name="weights_and_times" value="1" checked/);
    const brewer = { name: 'V60', family: 'pour_over', is_active: '1' };
    await t.post('/gear/brewers', { ...brewer, asked_weights: '1', weights_and_times: '1' });
    expect(setting(t)).toBe(1);
    expect(await words(await t.request('/gear/brewers/new'))).not.toContain('Weights and times');
    // A later brewer never touches it.
    await t.post('/gear/brewers', { ...brewer, name: 'Kalita' });
    expect(setting(t)).toBe(1);
  });

  it('stands apart from the brewer, since it is about every cup', async () => {
    const t = await testApp({ newcomer: true });
    for (const path of ['/gear/brewers/new?then=cup', '/gear/brewers/new']) {
      const [brewer, measuring] = (await words(await t.request(path))).split('>Measuring</h2>');
      expect(rows(brewer ?? '')).toContain('Kind');
      expect(rows(brewer ?? '')).not.toContain('Weights and times');
      expect(rows(measuring ?? '')).toEqual(['Weights and times']);
      expect(measuring).toContain('Cups ask for grams, time and temperature');
      expect(measuring).toContain('This goes for every cup, whatever you make it with.');
    }
  });

  it('is a switch on Gear that is kept as soon as it is flipped', async () => {
    const t = await testApp();
    expect(await words(await t.request('/gear'))).toMatch(/name="weights_and_times" value="1" checked/);
    const off = await t.post('/gear/measuring', {}, { 'HX-Request': 'true' });
    expect(off.status).toBe(204);
    expect(setting(t)).toBe(0);
    expect(await words(await t.request('/gear'))).not.toMatch(/name="weights_and_times" value="1" checked/);
    // Without scripts it is an ordinary form.
    const on = await t.post('/gear/measuring', { weights_and_times: '1' });
    expect(on.headers.get('Location')).toBe('/gear?done=settings-saved');
    expect(setting(t)).toBe(1);
  });

  it('decides which rows each kind of brewer has', async () => {
    const t = await testApp();
    stock(t);
    const shown = async (brewer: number) =>
      numbersOn(await words(await t.request(`/cups/new?bag=1&brewer=${brewer}`)));
    expect(await shown(1)).toEqual(['Dose', 'Water']);
    expect(await shown(2)).toEqual(['Dose', 'Water', 'Steep time', 'Temperature']);
    expect(await shown(3)).toEqual(['Dose', 'Water', 'Time', 'Temperature']);
    expect(await shown(4)).toEqual(['Dose', 'Yield', 'Shot time']);
    await t.post('/gear/measuring', {});
    for (const brewer of [1, 2, 3, 4, 5]) expect(await shown(brewer)).toEqual([]);
    // Everything that needs no scale is still there.
    const v60 = rows(await words(await t.request('/cups/new?bag=1&brewer=3')));
    expect(v60.slice(0, 3)).toEqual(['Brewer', 'Technique', 'Rating']);
  });

  it('never saves a number nobody measured', async () => {
    const t = await testApp({ newcomer: true });
    stock(t);
    await t.post('/cups', { ...cup, brewer: '2', rating: '7' });
    expect(t.sqlite.prepare('select dose_dg, water_dg, time_s, temp_dc from cups').get()).toEqual({
      dose_dg: null,
      water_dg: null,
      time_s: null,
      temp_dc: null,
    });
    // Nothing was picked up from that cup, so the form does not say there was.
    expect(await words(await t.request('/cups/new?bag=1'))).not.toContain('Picked up from');
  });

  it('leaves the numbers a cup or a recipe already has', async () => {
    const t = await testApp();
    stock(t);
    await t.post('/cups', { ...cup, brewer: '3', dose: '18.0', water: '290', time: '2:45', rating: '8' });
    await t.post('/recipes?family=pour_over', { name: 'House V60', brewer: '3', dose: '15.0' });
    await t.post('/gear/measuring', {});
    // A new cup, even one brewed again from it, starts without them.
    expect(numbersOn(await words(await t.request('/cups/new?bag=1&brewer=3&from=1')))).toEqual([]);
    const edit = await words(await t.request('/cups/1/edit'));
    // The last one is the time of day, under When.
    expect(numbersOn(edit)).toEqual(['Dose', 'Water', 'Time', 'Temperature', 'Time']);
    expect(edit).toContain('value="18.0"');
    expect(numbersOn(await words(await t.request('/recipes/1/edit')))).toContain('Dose');
    expect(await words(await t.request('/cups/1'))).toContain('18.0 g');
  });
});

describe('a drip machine', () => {
  it('keeps milk and ice, and nothing it was not asked', async () => {
    const t = await testApp();
    stock(t);
    const fields = { brewer: '1', dose: '30.0', water: '500', milk: 'oat', iced: '1' };
    await t.post('/cups', {
      ...cup,
      ...fields,
      time: '5:00',
      technique: 'Pressed the button',
      drink: 'latte',
    });
    const saved = t.sqlite.prepare('select * from cups').get();
    expect(saved).toMatchObject({ family: 'drip', dose_dg: 300, water_dg: 5000, milk: 'oat', is_iced: 1 });
    expect(saved).toMatchObject({ time_s: null, technique: null, drink: null, grinder_id: null });
  });
});

describe("a coffee's cup history without numbers", () => {
  const heads = (html: string) =>
    [...html.matchAll(/kx-history__head" aria-hidden="true">([\s\S]*?)<\/div>/g)].map((m) =>
      [...(m[1] ?? '').matchAll(/<span>([^<]*)/g)].map((s) => s[1]),
    );

  it('leaves out the columns that would be all dashes', async () => {
    const t = await testApp({ newcomer: true });
    stock(t);
    await t.post('/cups', { ...cup, brewer: '1', milk: 'whole', rating: '7' });
    await t.post('/cups', { ...cup, brewer: '2', rating: '8' });
    const page = await words(await t.request('/coffees/1'));
    expect(heads(page)).toEqual(
      expect.arrayContaining([
        ['Milk', 'Rating'],
        ['Brewer', 'Rating'],
      ]),
    );
    // Asked for, every column stands, dashes and all.
    await t.post('/gear/measuring', { weights_and_times: '1' });
    expect(heads(await words(await t.request('/coffees/1')))).toEqual(
      expect.arrayContaining([
        ['Dose', 'Water', 'Milk', 'Rating'],
        ['Grind', 'Dose', 'Water', 'Time', 'Rating'],
      ]),
    );
  });
});
