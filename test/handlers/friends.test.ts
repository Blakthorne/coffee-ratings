// Sending a coffee to a friend and answering one, from both sides. The two diaries meet for
// real in test/workers/friends.test.ts; here the way between them is a list.
import { randomBytes } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { keepCoffee, keepReply, sendWaiting } from '../../src/modules/friends/delivery.ts';
import { type Parcel, readParcel } from '../../src/modules/friends/parcel.ts';
import { sweepOrphans } from '../../src/photos/store.ts';
import { movableClock, NOW, ORIGIN, SITE, testApp, words } from '../support/app.ts';

const main = (page: string) => page.slice(page.indexOf('<main'), page.indexOf('</main>'));

/** The owner's diary with one of everything, and friends on the list. */
async function setup(names: { me?: string | null; friends?: (string | null)[] } = {}) {
  const clock = movableClock();
  const t = await testApp({ clock });
  t.sqlite.exec(`
    insert into roasters (id, name, city, notes) values (1, 'North Lantern', 'Savannah', 'Ask for Jo');
    insert into coffees (id, roaster_id, name, country, region, process, producer, source_url) values
      (1, 1, 'Hambela Natural', 'ET', 'Guji', 'natural', 'METAD', 'https://roaster.example/hambela'),
      (2, 1, 'Kiamabara AA', 'KE', null, 'washed', null, null);
    insert into coffee_flavors (coffee_id, flavor_id) select 1, id from flavors where name in ('blueberry', 'jasmine');
    insert into coffee_varieties (coffee_id, variety_id) select 1, id from varieties where name = 'Heirloom';
    insert into bags (id, coffee_id, opened_on, verdict_rating, verdict_notes, price_cents, price_currency)
      values (1, 1, '2026-12-01', 18, 'My secret notes', 2150, 'USD');
    insert into brewers (id, name, family) values (1, 'V60', 'pour_over');
    insert into places (id, name, kind, city, region, notes) values (1, 'Corner Counter', 'cafe', 'Portland', 'Oregon', 'Quiet at 3');
    insert into cups (id, kind, drank_on, coffee_id, bag_id, brewer_id, family, rating) values (1, 'home', '2026-12-02', 1, 1, 1, 'pour_over', 17);
    insert into cups (id, kind, drank_on, place_id, drink, rating, coffee_text, notes) values
      (2, 'cafe', '2026-12-03', 1, 'flat_white', 17, 'House blend', 'With my boss');
    insert into cups (id, kind, drank_on, place_id, drink, coffee_id) values (3, 'cafe', '2026-12-04', 1, 'filter', 2);`);
  if (names.me !== null) await t.accounts.chooseName(1, names.me ?? 'David');
  const ids: number[] = [];
  for (const [i, name] of (names.friends ?? ['Sam']).entries()) {
    const { personId } = await t.accounts.invite(1, `friend${i}@example.com`, SITE);
    await t.accounts.startSession(personId, 'A phone');
    if (name) await t.accounts.chooseName(personId, name);
    ids.push(personId);
  }
  const me = names.me === null ? null : (names.me ?? 'David');
  return { ...t, ...t.as({ name: me }), clock, friendIds: ids, sam: String(ids[0] ?? '') };
}

const SENT: Parcel = {
  note: 'You never taste the fruit. Try this.',
  rating: 18,
  rated: 'verdict',
  coffee: {
    roaster: { name: 'Harbor', city: 'Savannah', country: 'US', website: null },
    ...{ name: 'Kiambu', form: 'beans', roastLevel: 'light', roastFor: null, caffeine: 'regular' },
    ...{ isBlend: 0, blendNotes: null, country: 'KE', region: 'Kiambu', producer: null, process: 'washed' },
    ...{ processOther: null, processDetail: null, altitudeMinM: 1700, altitudeMaxM: 1800, harvest: null },
    ...{ sourceUrl: null, flavors: ['blackcurrant', 'panela'], varieties: ['SL28', 'Ruiru 99'] },
  },
  cafe: null,
  photos: [],
};
const CAFE: Parcel = {
  ...{ note: 'Go on a Tuesday.', rating: 17, rated: 'cup', coffee: null, photos: [] },
  cafe: {
    ...{ name: 'Tidewater', kind: 'cafe', address: '1 Pier Rd', city: 'Astoria', region: 'Oregon' },
    ...{ country: 'US', website: null, drink: 'Cortado', coffeeText: null },
  },
};

type App = Awaited<ReturnType<typeof setup>>;
/** Has something from David arrive in this diary, and gives its id. */
async function arrive(t: App, parcel: Parcel = SENT, fromPerson = 7): Promise<string> {
  const id = randomBytes(16).toString('hex');
  await keepCoffee(
    { db: t.db, photos: t.photos.store, clock: t.clock },
    { id, fromPerson, fromName: 'David', parcel: JSON.stringify(parcel), site: ORIGIN },
  );
  return id;
}
const received = (t: App) => t.db.selectFrom('receivedCoffees').selectAll().executeTakeFirstOrThrow();
const sent = (t: App) => t.db.selectFrom('sentCoffees').selectAll().executeTakeFirstOrThrow();

describe('sending a coffee', () => {
  it('is offered on a coffee and on a cup', async () => {
    const { request } = await setup();
    expect(await words(await request('/coffees/1'))).toContain('href="/coffees/1/send"');
    // A cup made at home sends its coffee; one from a café sends the café too.
    expect(await words(await request('/cups/1'))).toContain('href="/coffees/1/send"');
    expect(await words(await request('/cups/2'))).toContain('href="/cups/2/send"');
  });

  it('chooses the only friend, and names them on the button', async () => {
    const { request } = await setup();
    const page = await words(await request('/coffees/1/send'));
    expect(page).toContain('Your verdict 9.0');
    expect(page).toMatch(/name="to" value="2" checked/);
    expect(page).toMatch(/data-names-friend[^>]*>\s*Send to Sam/);
    expect(page).toContain("Sam gets a copy of what's on this page.");
  });

  it('chooses nobody when there are several, and asks', async () => {
    const { request, post, friends } = await setup({ friends: ['Sam', 'Priya'] });
    const page = await words(await request('/coffees/1/send'));
    expect(page).not.toMatch(/name="to" value="\d" checked/);
    expect(page.indexOf('Priya')).toBeLessThan(page.indexOf('Sam'));
    const res = await post('/coffees/1/send', { note: 'Try it' });
    expect(res.status).toBe(422);
    const again = await words(res);
    expect(again).toContain('Pick a friend to send it to.');
    expect(again).toContain('One thing needs a quick look before this can be sent.');
    expect(again).toContain('Try it');
    expect(friends.coffees).toEqual([]);
  });

  it('sends a copy of the coffee, and nothing the page did not show', async () => {
    const t = await setup();
    const res = await t.post('/coffees/1/send', { to: t.sam, note: ' Try this.\r\nReally. ' });
    expect(res.headers.get('Location')).toBe('/coffees/1?done=coffee-sent');
    const [envelope] = t.friends.coffees;
    expect(envelope).toMatchObject({ to: 2, fromPerson: 1, fromName: 'David', site: ORIGIN });
    const parcel = readParcel(envelope?.parcel ?? '');
    expect(parcel).toMatchObject({ note: 'Try this.\nReally.', rating: 18, rated: 'verdict', cafe: null });
    expect(parcel.coffee).toMatchObject({
      name: 'Hambela Natural',
      roaster: { name: 'North Lantern', city: 'Savannah' },
      flavors: ['blueberry', 'jasmine'],
      varieties: ['Heirloom'],
      sourceUrl: 'https://roaster.example/hambela',
    });
    for (const secret of ['My secret notes', 'Ask for Jo', '2150']) {
      expect(envelope?.parcel).not.toContain(secret);
    }
    expect((await sent(t)).arrivedAt).toBe(NOW);
    const page = main(await words(await t.request('/coffees/1')));
    expect(page).toMatch(/Sent to[\s\S]*Sam[\s\S]*Sent today/);
  });

  it('sends a café cup with the place, the drink and the rating', async () => {
    const t = await setup();
    const form = await words(await t.request('/cups/2/send'));
    expect(form).toContain('House blend · Your rating 8.5');
    const res = await t.post('/cups/2/send', { to: t.sam });
    expect(res.headers.get('Location')).toBe('/cups/2?done=coffee-sent');
    const parcel = readParcel(t.friends.coffees[0]?.parcel ?? '');
    expect(parcel).toMatchObject({ note: null, rating: 17, rated: 'cup', coffee: null });
    expect(parcel.cafe).toMatchObject({
      ...{ name: 'Corner Counter', city: 'Portland', drink: 'Flat white', coffeeText: 'House blend' },
    });
    for (const secret of ['Quiet at 3', 'With my boss']) {
      expect(t.friends.coffees[0]?.parcel).not.toContain(secret);
    }
    expect(main(await words(await t.request('/cups/2')))).toContain('Sent to');
  });

  it('says where a coffee was had when it never came home', async () => {
    const t = await setup();
    expect(await words(await t.request('/coffees/2/send'))).toContain('Filter coffee at Corner Counter');
    await t.post('/coffees/2/send', { to: t.sam });
    const parcel = readParcel(t.friends.coffees[0]?.parcel ?? '');
    expect([parcel.coffee?.name, parcel.cafe?.name]).toEqual(['Kiamabara AA', 'Corner Counter']);
  });

  it('is not offered for a home cup by its own address', async () => {
    const { request } = await setup();
    expect((await request('/cups/1/send')).status).toBe(404);
    expect((await request('/coffees/99/send')).status).toBe(404);
  });

  it('goes to the same friend once', async () => {
    const t = await setup();
    await t.post('/coffees/1/send', { to: t.sam });
    const res = await t.post('/coffees/1/send', { to: t.sam });
    expect(res.status).toBe(422);
    expect(await words(res)).toContain('Sam already has this one from you.');
    expect(t.friends.coffees).toHaveLength(1);
  });

  it('refuses someone who is not a friend, and a note that is too long', async () => {
    const t = await setup();
    expect(await words(await t.post('/coffees/1/send', { to: '99' }))).toContain('Pick a friend');
    expect(await words(await t.post('/coffees/1/send', { to: '1' }))).toContain('Pick a friend');
    const long = await t.post('/coffees/1/send', { to: t.sam, note: 'x'.repeat(241) });
    expect(await words(long)).toContain('Keep it under 240 characters.');
    expect(t.friends.coffees).toEqual([]);
  });

  it('says so when there is nobody to send to', async () => {
    const { request } = await setup({ friends: [] });
    const page = await words(await request('/coffees/1/send'));
    expect(page).toContain('Your friends go here');
    expect(page).toContain('href="/settings/people"');
  });
});

describe('photos with a coffee', () => {
  async function withPhotos(count: number) {
    const t = await setup();
    const shas: string[] = [];
    for (let n = 0; n < count; n += 1) {
      const { sha } = await t.photos.store.save(new Blob([new Uint8Array([0xff, 0xd8, n])]));
      shas.push(sha);
    }
    return { ...t, shas };
  }

  it('start as the ones it has, and go as they were left', async () => {
    const t = await withPhotos(3);
    const [bag = '', cup = '', extra = ''] = t.shas;
    await t.post('/coffees/1', { roaster: 'North Lantern', name: 'Hambela Natural', photo: [bag, cup] });
    const form = await words(await t.request('/coffees/1/send'));
    expect(form).toContain(`value="${bag}"`);
    expect(form).toContain(`value="${cup}"`);
    // One taken off, one added on the way.
    await t.post('/coffees/1/send', { to: t.sam, photo: [bag, extra, 'f'.repeat(64), 'nonsense'] });
    const parcel = readParcel(t.friends.coffees[0]?.parcel ?? '');
    expect(parcel.photos).toEqual([bag, extra].map((sha) => ({ sha, bytes: 3 })));
  });

  it('are six at most', async () => {
    const t = await withPhotos(7);
    const res = await t.post('/coffees/1/send', { to: t.sam, photo: t.shas });
    expect(res.status).toBe(422);
    expect(await words(res)).toContain("That's a lot of photos. Keep the best 6.");
  });

  it('arrive with it, are shown once it is turned, and stay with the coffee', async () => {
    const t = await setup();
    const sha = 'c'.repeat(64);
    const data = new Uint8Array([0xff, 0xd8, 9]);
    t.photos.others.set('7', new Map([[`${sha}.jpg`, { data, at: 0 }]]));
    const gone = { sha: 'd'.repeat(64), bytes: 5 };
    const id = await arrive(t, { ...SENT, photos: [{ sha, bytes: 3 }, gone] });
    expect(readParcel((await received(t)).parcel).photos).toEqual([{ sha, bytes: 3 }]);
    const home = main(await words(await t.request('/')));
    expect(home.indexOf('kx-turn__after')).toBeLessThan(home.indexOf(`/photos/${sha}-thumb.jpg`));
    expect((await t.request(`/photos/${sha}.jpg`)).status).toBe(200);
    // The nightly sweep leaves them while it waits, and once it is one of this person's own.
    t.clock.set('2026-12-10T08:00:00.000Z');
    expect(await sweepOrphans(t.db, t.photos.store, t.clock)).toBe(0);
    await t.post(`/received/${id}/want`, {});
    expect(await sweepOrphans(t.db, t.photos.store, t.clock)).toBe(0);
    const { coffeeId } = await received(t);
    expect(await words(await t.request(`/coffees/${coffeeId}`))).toContain(`/photos/${sha}-thumb.jpg`);
    await t.post(`/coffees/${coffeeId}/delete`, {});
    expect(await sweepOrphans(t.db, t.photos.store, t.clock)).toBe(2);
  });

  it('are left out where there is no room for them', async () => {
    const t = await setup();
    const sha = 'c'.repeat(64);
    t.photos.others.set('7', new Map([[`${sha}.jpg`, { data: new Uint8Array([1]), at: 0 }]]));
    t.sqlite.exec(`insert into photos (coffee_id, sha256, width, height, bytes)
      values (1, '${'e'.repeat(64)}', 1, 1, ${1024 ** 3})`);
    await arrive(t, { ...SENT, photos: [{ sha, bytes: 3 }] });
    const row = await received(t);
    expect(readParcel(row.parcel)).toMatchObject({ note: SENT.note, photos: [] });
  });

  it('are kept until they have been sent', async () => {
    const t = await withPhotos(1);
    vi.spyOn(console, 'error').mockImplementation(() => {});
    t.friends.post.down = true;
    await t.post('/coffees/1/send', { to: t.sam, photo: t.shas });
    t.clock.set('2026-12-10T08:00:00.000Z');
    expect(await sweepOrphans(t.db, t.photos.store, t.clock)).toBe(0);
    t.friends.post.down = false;
    await sendWaiting({ db: t.db, post: t.friends.post, clock: t.clock }, 1);
    expect(await sweepOrphans(t.db, t.photos.store, t.clock)).toBe(2);
    vi.restoreAllMocks();
  });
});

describe('when it does not get there', () => {
  it('waits, says so on the coffee, and goes on the next try exactly as it was', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    const t = await setup();
    t.friends.post.down = true;
    const res = await t.post('/coffees/1/send', { to: t.sam, note: 'Try this.' });
    expect(res.headers.get('Location')).toBe('/coffees/1?done=coffee-sent');
    expect((await sent(t)).arrivedAt).toBeNull();
    expect(await words(await t.request('/coffees/1'))).toContain('Still on its way');
    expect(logged).toHaveBeenCalled();
    // The coffee changes meanwhile. What was sent does not.
    t.sqlite.exec("update coffees set name = 'Renamed' where id = 1");
    t.friends.post.down = false;
    const again = () => sendWaiting({ db: t.db, post: t.friends.post, clock: t.clock }, 1);
    await again();
    await again();
    expect(t.friends.coffees).toHaveLength(1);
    expect(readParcel(t.friends.coffees[0]?.parcel ?? '').coffee?.name).toBe('Hambela Natural');
    expect((await sent(t)).arrivedAt).toBe(NOW);
    vi.restoreAllMocks();
  });
});

describe('a coffee that arrives', () => {
  it('shows who and why first, with the coffee facing away', async () => {
    const t = await setup();
    await arrive(t);
    const home = main(await words(await t.request('/')));
    expect(home).toContain('A coffee for you');
    expect(home).toMatch(/From\s+David/);
    expect(home).toContain('You never taste the fruit. Try this.');
    expect(home).toMatch(/aria-label="The coffee"[^>]*inert[\s\S]*Kiambu/);
    expect(home).toContain("David's verdict");
    expect(home).toContain('See the coffee');
  });

  it('is kept once, however often it is sent', async () => {
    const t = await setup();
    const id = await arrive(t);
    const envelope = { id, fromPerson: 7, fromName: 'David', parcel: JSON.stringify(CAFE), site: ORIGIN };
    expect(await keepCoffee({ db: t.db, photos: t.photos.store, clock: t.clock }, envelope)).toBe(false);
    expect(readParcel((await received(t)).parcel).coffee?.name).toBe('Kiambu');
  });

  it('stays turned over once it has been', async () => {
    const t = await setup();
    const id = await arrive(t);
    const quiet = await t.post(`/received/${id}/open`, {}, { 'HX-Request': 'true' });
    expect(quiet.status).toBe(204);
    const home = main(await words(await t.request('/')));
    expect(home).not.toContain('kx-turn');
    expect(home).toContain('Want to try');
    // Without scripts the button leads back to Home.
    expect((await t.post(`/received/${id}/open`, {})).headers.get('Location')).toBe('/');
  });

  it('takes the place of the blank label for someone new, one at a time', async () => {
    const t = await setup();
    t.sqlite.exec('delete from cups');
    expect(await words(await t.request('/'))).toContain('Your first cup goes here');
    await arrive(t);
    t.clock.set('2026-12-06T20:16:00.000Z');
    await arrive(t, CAFE);
    const home = main(await words(await t.request('/')));
    expect(home).not.toContain('Your first cup goes here');
    expect(home).toContain('One more is waiting after this.');
    expect(home).not.toContain('Tidewater');
  });

  it('joins the want-to-try list with everything the sender knew', async () => {
    const t = await setup();
    const id = await arrive(t);
    const res = await t.post(`/received/${id}/want`, {});
    expect(res.headers.get('Location')).toBe('/?done=coffee-wanted');
    const { coffeeId } = await received(t);
    const coffee = await t.db
      .selectFrom('coffees')
      .innerJoin('roasters', 'roasters.id', 'coffees.roasterId')
      .select(['coffees.name', 'region', 'altitudeMaxM', 'wantToTry', 'verdictRating', 'roasters.city'])
      .where('coffees.id', '=', coffeeId)
      .executeTakeFirst();
    expect(coffee).toEqual({
      ...{ name: 'Kiambu', region: 'Kiambu', altitudeMaxM: 1800, wantToTry: 1, verdictRating: null },
      city: 'Savannah',
    });
    const page = main(await words(await t.request(`/coffees/${coffeeId}`)));
    expect(page).toContain('blackcurrant · panela');
    expect(page).toContain('Ruiru 99, SL28');
    expect(page).toMatch(/From David[\s\S]*You never taste the fruit[\s\S]*David's verdict[\s\S]*9\.0/);
    // Nothing to tell yet.
    expect(page).not.toContain('Tell David');
    // A second press changes nothing.
    await t.post(`/received/${id}/want`, {});
    expect(await t.db.selectFrom('coffees').select('id').where('name', '=', 'Kiambu').execute()).toHaveLength(
      1,
    );
  });

  it('can be put away, and tells nobody', async () => {
    const t = await setup();
    const id = await arrive(t);
    const res = await t.post(`/received/${id}/pass`, {});
    expect(res.headers.get('Location')).toBe('/?done=put-away');
    expect(main(await words(await t.request('/')))).not.toContain('A coffee for you');
    expect(t.friends.replies).toEqual([]);
    expect(await t.db.selectFrom('coffees').select('id').where('name', '=', 'Kiambu').execute()).toEqual([]);
  });

  it('says so when it is one they have had, and leaves theirs as it is', async () => {
    const t = await setup();
    const theirs = SENT.coffee as NonNullable<Parcel['coffee']>;
    const known = {
      ...theirs,
      name: 'HAMBELA natural',
      roaster: { ...theirs.roaster, name: 'north lantern' },
    };
    const id = await arrive(t, { ...SENT, coffee: known });
    const home = main(await words(await t.request('/')));
    expect(home).toContain("You've had this one too");
    expect(home).toMatch(/<dt>You<\/dt><dd>9\.0<\/dd>/);
    expect(home).toContain("Keep David's note");
    // They have a verdict already, so there is something to tell at once.
    const res = await t.post(`/received/${id}/want`, {});
    expect(res.headers.get('Location')).toBe(`/?done=coffee-kept&tell=${id}`);
    expect(await received(t)).toMatchObject({ coffeeId: 1, answer: 'want' });
    expect(
      await t.db.selectFrom('coffees').select(['name', 'wantToTry', 'country']).where('id', '=', 1).execute(),
    ).toEqual([{ name: 'Hambela Natural', wantToTry: 0, country: 'ET' }]);
  });
});

describe('a café that arrives', () => {
  it('goes on the want-to-visit list', async () => {
    const t = await setup();
    const id = await arrive(t, CAFE);
    const home = main(await words(await t.request('/')));
    expect(home).toContain('A café for you');
    expect(home).toMatch(/Cortado[\s\S]*Tidewater[\s\S]*Astoria · Oregon[\s\S]*David's rating/);
    expect(home).toContain('Want to visit');
    await t.post(`/received/${id}/want`, {});
    const { placeId } = await received(t);
    expect(
      await t.db
        .selectFrom('places')
        .select(['name', 'address', 'wantToVisit'])
        .where('id', '=', placeId)
        .execute(),
    ).toEqual([{ name: 'Tidewater', address: '1 Pier Rd', wantToVisit: 1 }]);
    const page = main(await words(await t.request(`/places/${placeId}`)));
    expect(page).toMatch(/From David[\s\S]*Go on a Tuesday\.[\s\S]*Cortado/);
  });

  it('brings its coffee along when it names one', async () => {
    const t = await setup();
    const id = await arrive(t, { ...CAFE, coffee: SENT.coffee });
    const home = main(await words(await t.request('/')));
    expect(home).toContain('Cortado at Tidewater');
    expect(home.replace(/\s+/g, ' ')).toContain(
      'The coffee goes on Want to try, and Tidewater on Want to visit.',
    );
    const res = await t.post(`/received/${id}/want`, {});
    expect(res.headers.get('Location')).toBe('/?done=both-wanted');
    const row = await received(t);
    expect(row.coffeeId && row.placeId).toBeTruthy();
    expect(await words(await t.request(`/coffees/${row.coffeeId}`))).toContain(
      `href="/places/${row.placeId}"`,
    );
  });

  it('is the same place only in the same city', async () => {
    const t = await setup();
    const cafe = CAFE.cafe as NonNullable<Parcel['cafe']>;
    const elsewhere = await arrive(t, { ...CAFE, cafe: { ...cafe, name: 'Corner Counter' } });
    await t.post(`/received/${elsewhere}/want`, {});
    const same = await arrive(t, { ...CAFE, cafe: { ...cafe, name: 'corner counter', city: 'portland' } });
    const home = main(await words(await t.request('/')));
    expect(home).toContain("You've been here too");
    await t.post(`/received/${same}/want`, {});
    const rows = await t.db
      .selectFrom('places')
      .select(['id', 'city', 'wantToVisit'])
      .orderBy('id')
      .execute();
    expect(rows).toEqual([
      { id: 1, city: 'Portland', wantToVisit: 0 },
      { id: 2, city: 'Astoria', wantToVisit: 1 },
    ]);
  });
});

describe('telling a friend what you thought', () => {
  /** A coffee from David, wanted, bought and opened. */
  async function tried() {
    const t = await setup();
    const id = await arrive(t);
    await t.post(`/received/${id}/want`, {});
    const coffeeId = (await received(t)).coffeeId as number;
    t.sqlite.exec(`insert into bags (id, coffee_id, opened_on) values (9, ${coffeeId}, '2026-12-05')`);
    return { ...t, id, coffeeId };
  }

  it('is offered once, after the verdict', async () => {
    const t = await tried();
    const back = encodeURIComponent(`/coffees/${t.coffeeId}`);
    const verdict = { rating: '8', rating_half: '1' };
    const res = await t.post(`/bags/9/verdict?back=${back}`, verdict);
    const to = res.headers.get('Location') ?? '';
    expect(to).toBe(`/coffees/${t.coffeeId}?done=verdict-saved&tell=${t.id}`);
    const page = await words(await t.request(to));
    expect(page).toContain('data-sheet-now');
    expect(page).toContain('Tell David what you thought?');
    expect(page).toContain('Your 8.5 goes back');
    // Asked and passed on: the next verdict does not bring it up, but the page still can.
    const next = await t.post(`/bags/9/verdict?back=${back}`, { ...verdict, rating: '9' });
    expect(next.headers.get('Location')).toBe(`/coffees/${t.coffeeId}?done=verdict-saved`);
    const coffee = await words(await t.request(`/coffees/${t.coffeeId}`));
    expect(coffee).not.toContain('data-sheet-now');
    expect(coffee).toContain(`href="/coffees/${t.coffeeId}?tell=${t.id}"`);
  });

  it('is not offered for a verdict taken back, or for a coffee nobody sent', async () => {
    const t = await tried();
    expect((await t.post('/bags/9/verdict?back=%2F', { rating: '' })).headers.get('Location')).toBe(
      '/?done=verdict-saved',
    );
    expect((await t.post('/bags/1/verdict?back=%2F', { rating: '8' })).headers.get('Location')).toBe(
      '/?done=verdict-saved',
    );
  });

  it('sends the verdict with a line, once', async () => {
    const t = await tried();
    await t.post('/bags/9/verdict', { rating: '8', rating_half: '1' });
    const tell = (line: string) => t.post(`/received/${t.id}/tell?back=%2Fcoffees%2F${t.coffeeId}`, { line });
    const res = await tell(' OK, fine. Blueberry. ');
    expect(res.headers.get('Location')).toBe(`/coffees/${t.coffeeId}?done=told`);
    await tell('And another thing');
    expect(t.friends.replies).toEqual([{ to: 7, id: t.id, rating: 17, line: 'OK, fine. Blueberry.' }]);
    const page = main(await words(await t.request(`/coffees/${t.coffeeId}`)));
    expect(page).toMatch(/What you told David[\s\S]*OK, fine\. Blueberry\./);
    expect(page).not.toContain('Tell David');
  });

  it('is not possible before there is a verdict, or for one passed on', async () => {
    const t = await tried();
    await t.post(`/received/${t.id}/tell`, { line: 'Hm' });
    expect(t.friends.replies).toEqual([]);
    const passed = await arrive(t, CAFE);
    await t.post(`/received/${passed}/pass`, {});
    expect((await t.post(`/received/${passed}/tell`, {})).status).toBe(404);
  });

  it('is offered after a rated cup at the café', async () => {
    const t = await setup();
    const id = await arrive(t, CAFE);
    await t.post(`/received/${id}/want`, {});
    const { placeId } = await received(t);
    const cup = { place: String(placeId), drink: 'latte', drank_on: '2026-12-06' };
    const unrated = await t.post('/cups/cafe', cup);
    expect(unrated.headers.get('Location')).not.toContain('tell=');
    const res = await t.post('/cups/cafe', { ...cup, rating: '9' });
    expect(res.headers.get('Location')).toMatch(new RegExp(`&tell=${id}$`));
    await t.post(`/received/${id}/tell`, {});
    expect(t.friends.replies).toEqual([{ to: 7, id, rating: 18, line: null }]);
  });

  it('is offered after a verdict given with a cup', async () => {
    const t = await tried();
    const cup = { bag: '9', brewer: '1', drank_on: '2026-12-06', rating: '8', bag_verdict: '8.0' };
    const res = await t.post('/cups', cup);
    expect(res.headers.get('Location')).toMatch(new RegExp(`&tell=${t.id}$`));
  });

  it('waits when it does not get there', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const t = await tried();
    await t.post('/bags/9/verdict', { rating: '8' });
    t.friends.post.down = true;
    await t.post(`/received/${t.id}/tell`, {});
    expect((await received(t)).replyArrivedAt).toBeNull();
    t.friends.post.down = false;
    await sendWaiting({ db: t.db, post: t.friends.post, clock: t.clock }, 1);
    expect(t.friends.replies).toHaveLength(1);
    expect((await received(t)).replyArrivedAt).toBe(NOW);
    vi.restoreAllMocks();
  });
});

describe('hearing back', () => {
  it('shows both figures on Home until it is put away, and stays on the coffee', async () => {
    const t = await setup();
    await t.post('/coffees/1/send', { to: t.sam });
    const { id } = await sent(t);
    await keepReply(t, { id, rating: 17, line: 'OK, fine. Blueberry.' });
    await keepReply(t, { id, rating: 2, line: 'Changed my mind' });
    const home = main(await words(await t.request('/')));
    expect(home).toContain('Sam tried your coffee');
    expect(home).toMatch(/<dt>You<\/dt><dd>9\.0<\/dd>[\s\S]*<dt>Sam<\/dt><dd>8\.5<\/dd>/);
    expect(home).toContain('OK, fine. Blueberry.');
    // A coffee from a friend goes first: a screen has one label.
    const other = await arrive(t);
    expect(main(await words(await t.request('/')))).not.toContain('Sam tried your coffee');
    await t.post(`/received/${other}/pass`, {});
    await t.post(`/sent/${id}/away`, {});
    expect(main(await words(await t.request('/')))).not.toContain('Sam tried your coffee');
    expect(main(await words(await t.request('/coffees/1')))).toMatch(
      /Sent to[\s\S]*OK, fine\. Blueberry\.[\s\S]*8\.5/,
    );
  });

  it('counts as arrived, when word of that was lost', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const t = await setup();
    t.friends.post.down = true;
    await t.post('/coffees/1/send', { to: t.sam });
    await keepReply(t, { id: (await sent(t)).id, rating: 17, line: null });
    expect(await sent(t)).toMatchObject({ arrivedAt: NOW, replyRating: 17 });
    vi.restoreAllMocks();
  });
});

describe('names', () => {
  it('are asked for before the first coffee is sent, and lead back to it', async () => {
    const t = await setup({ me: null });
    const to = (await t.request('/coffees/1/send')).headers.get('Location') ?? '';
    expect(to).toBe('/settings/name?next=%2Fcoffees%2F1%2Fsend');
    expect(await words(await t.request(to))).toContain('What do your friends call you?');
    expect(await words(await t.post(to, { name: ' ' }))).toContain(
      'Your friend needs to know who it is from.',
    );
    expect((await t.post(to, { name: '  David \n P ' })).headers.get('Location')).toBe('/coffees/1/send');
    expect(await t.accountsDb.selectFrom('people').select('name').where('id', '=', 1).execute()).toEqual([
      { name: 'David P' },
    ]);
  });

  it('can be changed or taken back in Settings, and belong to one person', async () => {
    const t = await setup();
    expect(await words(await t.request('/settings'))).toMatch(/Your name[\s\S]*David/);
    expect(await words(await t.post('/settings/name', { name: 'sam' }))).toContain(
      'Someone here already goes by sam. Try adding an initial.',
    );
    expect(await words(await t.post('/settings/name', { name: 'x'.repeat(41) }))).toContain('a little long');
    expect((await t.post('/settings/name', { name: '' })).headers.get('Location')).toBe(
      '/settings?done=name-saved',
    );
  });

  it('let two friends find each other, and nobody sees an address', async () => {
    const { accounts, friendIds } = await setup({ friends: ['Sam', 'Priya', null] });
    const [sam = 0, priya = 0, unnamed = 0] = friendIds;
    const names = async (id: number) => (await accounts.friendsOf(id)).map((f) => f.name);
    expect(await names(1)).toEqual(['friend2', 'Priya', 'Sam']);
    expect(await names(sam)).toEqual(['David', 'Priya']);
    expect(await names(priya)).toEqual(['David', 'Sam']);
    expect(await names(unnamed)).toEqual(['David']);
    await accounts.chooseName(1, '');
    expect(await names(sam)).toEqual(['Priya', 'The owner']);
  });

  it('leave with whoever is let go, and wait for whoever has not been here', async () => {
    const { accounts, friendIds } = await setup({ friends: ['Sam', 'Priya'] });
    const [sam = 0, priya = 0] = friendIds;
    await accounts.letGo(1, sam);
    await accounts.invite(1, 'new@example.com', SITE);
    expect((await accounts.friendsOf(1)).map((f) => f.name)).toEqual(['Priya']);
    expect(await accounts.friendsOf(sam)).toEqual([]);
    expect(await accounts.chooseName(priya, 'Sam')).toBeNull();
  });
});

describe('the email', () => {
  it('says who, goes to people on the list, and is not missed if it fails', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { accounts, coffees, mail, friendIds } = await setup();
    const sam = friendIds[0] ?? 0;
    await accounts.tellOfCoffee(sam, 'David', ORIGIN);
    expect(coffees).toEqual([{ to: 'friend0@example.com', from: 'David', site: ORIGIN }]);
    mail.down = true;
    await accounts.tellOfCoffee(sam, 'David', ORIGIN);
    expect(JSON.stringify(logged.mock.calls)).not.toContain('friend0@example.com');
    mail.down = false;
    await accounts.letGo(1, sam);
    await accounts.tellOfCoffee(sam, 'David', ORIGIN);
    expect(coffees).toHaveLength(1);
    vi.restoreAllMocks();
  });
});
