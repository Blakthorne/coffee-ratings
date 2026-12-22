import { describe, expect, it, vi } from 'vitest';
import { hashToken } from '../../src/accounts/accounts.ts';
import { LEAKED, movableClock, OWNER, SITE, testApp, testSignIn, words } from '../support/app.ts';

const GOOD = 'two sugars, no regrets';
const OTHER = 'one more for the road';
const STRANGER = 'stranger@example.com';

/** Minutes after the tests' own now, 20:15. */
const later = (minutes: number) => {
  const total = 20 * 60 + 15 + minutes;
  const two = (n: number) => String(n).padStart(2, '0');
  return `2026-12-${two(6 + Math.floor(total / 1440))}T${two(Math.floor(total / 60) % 24)}:${two(total % 60)}:00.000Z`;
};

/** The sign-in pages, with a password already chosen for the owner. */
async function withPassword(clock = movableClock()) {
  const t = await testSignIn({ clock });
  const session = await t.accounts.startSession(1, 'Safari on Mac', undefined, true);
  await t.accounts.choosePassword(1, hashToken(session), SITE, { current: '', password: GOOD });
  t.notices.length = 0;
  const attempt = (password: string, email = OWNER) => t.newBrowser().post('/sign-in', { email, password });
  const miss = async (times: number, email = OWNER) => {
    for (let i = 0; i < times; i += 1) await attempt('not this one', email);
  };
  /** As if this many had been missed already, without the slow work of each. */
  const missed = async (times: number) => {
    await miss(1);
    t.sqlite.prepare('update password_misses set misses = ?').run(times);
  };
  return { ...t, clock, session, attempt, miss, missed };
}

/** Checking a password is slow on purpose, and slower still on GitHub's machines. */
vi.setConfig({ testTimeout: 30_000 });

describe('signing in with a password', () => {
  it('leads to the page asked for, on a device that stays signed in', async () => {
    const t = await withPassword();
    const res = await t.post('/sign-in', {
      email: ` ${OWNER.toUpperCase()} `,
      password: GOOD,
      next: '/coffees',
      tz: 'Europe/Lisbon',
    });
    expect(res.status).toBe(303);
    expect(res.headers.get('Location')).toBe('/coffees');
    const session = await t.accounts.checkSession(t.jar.get('dialed_session') ?? '');
    expect(session?.who).toMatchObject({ personId: 1, timeZone: 'Europe/Lisbon' });
  });

  it('asks again kindly, keeps the address, and never sends the password back', async () => {
    const t = await withPassword();
    const blank = await words(await t.post('/sign-in', { email: '', password: GOOD }));
    expect(blank).toContain('Type your email address to sign in.');
    expect(blank).not.toContain(GOOD);
    const none = await words(await t.post('/sign-in', { email: OWNER, password: '' }));
    expect(none).toContain('Type your password, or have a code emailed instead.');
    expect(none).toContain(`value="${OWNER}"`);
    const wrong = await t.post('/sign-in', { email: OWNER, password: 'not this one', next: '/coffees' });
    expect(wrong.status).toBe(422);
    const page = await words(wrong);
    expect(page).toContain("That email and password don't go together.");
    expect(page).toContain('value="/coffees"');
    expect(page).not.toContain('not this one');
    expect(t.jar.has('dialed_session')).toBe(false);
  });

  it('says the same to a stranger, and to a friend with no password, at every stage', async () => {
    const t = await withPassword();
    await t.accounts.invite(1, 'friend@example.com', SITE);
    const everyone = [OWNER, STRANGER, 'friend@example.com'];
    /** What each of them is told by one more wrong try, which has to be the same thing. */
    const told = async () => {
      const pages = new Set<string>();
      for (const email of everyone) {
        const res = await t.attempt('not this one', email);
        pages.add(`${res.status} ${(await words(res)).replaceAll(email, 'them')}`);
      }
      expect(pages.size).toBe(1);
      return [...pages][0];
    };
    expect(await told()).toContain("don't go together");
    // As if they had each missed this many times, the last of them with a wait still to run.
    const missed = (misses: number) =>
      t.sqlite.prepare('update password_misses set misses = ?, wait_until = ?').run(misses, later(4));
    missed(7);
    expect(await told()).toContain('Try again in 4 minutes');
    missed(100);
    expect(await told()).toContain("That's too many misses");
    expect(t.sqlite.prepare('select count(*) from password_misses').pluck().get()).toBe(3);
  });

  it('is over for someone let go, even if they come back', async () => {
    const t = await withPassword();
    await t.accounts.invite(1, 'friend@example.com', SITE);
    const token = await t.accounts.startSession(2, 'iPhone', undefined, true);
    await t.accounts.choosePassword(2, hashToken(token), SITE, { current: '', password: OTHER });
    expect((await t.attempt(OTHER, 'friend@example.com')).status).toBe(303);
    await t.accounts.letGo(1, 2);
    expect((await t.attempt(OTHER, 'friend@example.com')).status).toBe(422);
    await t.accounts.invite(1, 'friend@example.com', SITE);
    expect((await t.attempt(OTHER, 'friend@example.com')).status).toBe(422);
  });
});

describe('guessing at a password', () => {
  it('has to wait after five misses, twice as long each time, up to a quarter of an hour', async () => {
    const t = await withPassword();
    await t.missed(4);
    await t.miss(1);
    let now = 0;
    for (const minutes of [1, 2, 4, 8, 15, 15]) {
      const told = await words(await t.attempt(GOOD));
      expect(told).toContain(`Try again in ${minutes === 1 ? 'a minute' : `${minutes} minutes`}`);
      now += minutes;
      t.clock.set(later(now));
      await t.miss(1);
    }
    t.clock.set(later(now + 15));
    expect((await t.attempt(GOOD)).status).toBe(303);
  });

  it('starts from nothing again after the right one', async () => {
    const t = await withPassword();
    await t.missed(4);
    expect((await t.attempt(GOOD)).status).toBe(303);
    expect(t.sqlite.prepare('select * from password_misses').all()).toEqual([]);
    await t.miss(1);
    expect((await t.attempt(GOOD)).status).toBe(303);
  });

  it('is not counted while it waits, so nobody is made to wait longer by trying', async () => {
    const t = await withPassword();
    await t.miss(25);
    t.clock.set(later(1));
    expect((await t.attempt(GOOD)).status).toBe(303);
  });

  it('gains nothing from trying many at once', async () => {
    const t = await withPassword();
    await Promise.all(Array.from({ length: 30 }, () => t.attempt('not this one')));
    const { misses } = await t.db.selectFrom('passwordMisses').select('misses').executeTakeFirstOrThrow();
    expect(misses).toBe(5);
  });

  it('ends after a hundred, until a new one is chosen', async () => {
    const t = await withPassword();
    t.sqlite
      .prepare('insert into password_misses values (?, 100, ?, ?)')
      .run(hashToken(OWNER), later(0), later(15));
    t.clock.set(later(60));
    expect(await words(await t.attempt(GOOD))).toContain("That's too many misses");
    await t.accounts.choosePassword(1, hashToken(t.session), SITE, { current: '', password: OTHER });
    t.clock.set(later(61));
    expect((await t.attempt(OTHER)).status).toBe(422);
    const fresh = await t.accounts.startSession(1, 'iPhone', undefined, true);
    expect(
      await t.accounts.choosePassword(1, hashToken(fresh), SITE, { current: '', password: OTHER }),
    ).toBeNull();
    expect((await t.attempt(OTHER)).status).toBe(303);
  });

  it('never keeps a code or a passkey from working', async () => {
    const t = await withPassword();
    await t.miss(6);
    await t.post('/sign-in/email', { email: OWNER });
    expect((await t.post('/sign-in/code', { code: t.sent[0]?.code ?? '' })).status).toBe(303);
    // Signing in another way does not hand whoever is guessing a clean slate.
    expect(await words(await t.attempt('not this one'))).toContain('Try again in');
  });

  it('is forgotten after a month, and keeps no address that was typed', async () => {
    const t = await withPassword();
    await t.miss(3, STRANGER);
    const kept = () => t.sqlite.prepare('select * from password_misses').all();
    expect(kept()).toHaveLength(1);
    expect(JSON.stringify(kept())).not.toContain('stranger');
    t.clock.set('2027-01-10T09:00:00.000Z');
    await t.attempt(GOOD);
    expect(kept()).toHaveLength(0);
  });
});

describe('someone who never wants a password', () => {
  /** Signs in with a code, and says where that led. */
  async function codeFor(t: Awaited<ReturnType<typeof testSignIn>>, email: string) {
    const browser = t.newBrowser();
    await browser.post('/sign-in/email', { email });
    const res = await browser.post('/sign-in/code', { code: t.sent.at(-1)?.code ?? '' });
    expect(res.status).toBe(303);
    expect(await t.accounts.checkSession(browser.jar.get('dialed_session') ?? '')).not.toBeNull();
    return res.headers.get('Location');
  }

  it('comes in by invitation and goes on signing in with codes, asked only the once', async () => {
    const t = await testSignIn({ clock: movableClock() });
    const friend = 'friend@example.com';
    await t.accounts.invite(1, friend, SITE);
    const token = new URL(t.invitations[0]?.link ?? '').searchParams.get('token') ?? '';
    const came = await t.post('/sign-in/invitation', { token });
    expect(came.headers.get('Location')).toBe('/password/new');
    // What the offer does as it is shown (see below). They press Not now.
    await t.accounts.passwordOffered(2);
    for (let i = 0; i < 3; i += 1) expect(await codeFor(t, friend)).toBe('/passkeys/new');
    expect(t.sqlite.prepare('select * from passwords').all()).toEqual([]);
    expect(t.notices).toEqual([]);
  });

  it('is still offered a new one after a code if they once chose one, as it may be forgotten', async () => {
    const t = await withPassword();
    await t.accounts.passwordOffered(1);
    expect(await codeFor(t, OWNER)).toBe('/password/new?next=%2Fpasskeys%2Fnew');
  });

  it('sees an offer that can be passed on, and is remembered as having had it', async () => {
    const t = await testApp();
    expect(await t.accounts.offersPassword(1)).toBe(true);
    const page = await words(await t.request('/password/new?next=%2Fcoffees'));
    expect(page).toContain('Or skip this, and have a code emailed whenever you need one.');
    expect(page).toMatch(/href="\/coffees">Not now</);
    expect(await t.accounts.offersPassword(1)).toBe(false);
    expect((await t.request('/')).status).toBe(200);
  });
});

describe('choosing a password', () => {
  const password = (t: Awaited<ReturnType<typeof testApp>>) =>
    t.accountsDb.selectFrom('passwords').selectAll().executeTakeFirst();

  it('takes only the new one the first time, and the old one after that', async () => {
    const t = await testApp();
    const first = await words(await t.request('/settings/password'));
    expect(first).toContain('Choose a password');
    expect(first).not.toContain('Current password');
    expect(first).toContain('autocomplete="new-password"');
    const saved = await t.post('/settings/password', { password: GOOD });
    expect(saved.headers.get('Location')).toBe('/settings?done=password-saved');

    expect(await words(await t.request('/settings/password'))).toContain('Current password');
    const kept = await password(t);
    const skipped = await t.post('/settings/password', { password: OTHER });
    expect(skipped.status).toBe(422);
    expect(await words(skipped)).toContain('Type your current password first.');
    const wrong = await words(await t.post('/settings/password', { current: 'nope', password: OTHER }));
    expect(wrong).toContain("That isn't your current password.");
    expect(wrong).not.toContain(OTHER);
    expect(await password(t)).toEqual(kept);
    expect((await t.post('/settings/password', { current: GOOD, password: OTHER })).status).toBe(303);
    expect(await password(t)).not.toEqual(kept);
    expect(t.notices.map((n) => n.isFirst)).toEqual([true, false]);
  });

  it('cannot be used to guess the old one from a phone left open', async () => {
    const t = await testApp();
    await t.post('/settings/password', { password: GOOD });
    for (let i = 0; i < 5; i += 1) {
      await t.post('/settings/password', { current: 'nope', password: OTHER });
    }
    const res = await t.post('/settings/password', { current: GOOD, password: OTHER });
    expect(res.status).toBe(422);
    expect(await words(res)).toContain('Try again in a minute');
  });

  it('is offered after a code, whose holder needs no old one for a quarter of an hour', async () => {
    const clock = movableClock();
    const t = await testApp({ clock });
    await t.post('/settings/password', { password: GOOD });
    const session = hashToken(await t.accounts.startSession(1, 'iPhone', undefined, true));
    const fresh = t.as({ session });
    const page = await words(await fresh.request('/password/new?next=%2Fcoffees'));
    expect(page).toContain('Choose a new password');
    expect(page).toContain('href="/coffees"');
    const short = await words(await fresh.post('/password/new', { password: '2 short', next: '/coffees' }));
    expect(short).toContain('Make it at least 8 characters.');
    expect(short).toContain('value="/coffees"');
    const saved = await fresh.post('/password/new', { password: OTHER, next: '/coffees' });
    expect(saved.headers.get('Location')).toBe('/coffees');

    clock.set(later(16));
    expect((await fresh.request('/password/new')).headers.get('Location')).toBe('/settings/password');
    const late = await fresh.post('/password/new', { password: GOOD });
    expect(late.headers.get('Location')).toBe('/settings/password');
    expect((await t.accounts.usePassword(OWNER, OTHER)) as object).toEqual({ personId: 1 });
  });

  it('is not offered without the old one to someone a password let in', async () => {
    const t = await testApp();
    await t.post('/settings/password', { password: GOOD });
    expect((await t.request('/password/new')).headers.get('Location')).toBe('/settings/password');
  });

  it('says what is wrong with one, and never sends it back', async () => {
    const t = await testApp();
    for (const [password, why] of [
      ['', 'Choose a password first.'],
      ['2 short', 'Make it at least 8 characters.'],
      [LEAKED, 'turned up in a leak'],
    ] as const) {
      for (const path of ['/password/new', '/settings/password']) {
        const res = await t.post(path, { password });
        expect(res.status).toBe(422);
        const page = await words(res);
        expect(page).toContain(why);
        if (password) expect(page).not.toContain(password);
      }
    }
    expect(await password(t)).toBeUndefined();
    expect((await t.post('/password/new', { password: GOOD })).status).toBe(303);
    expect(t.notices).toEqual([
      { to: OWNER, isFirst: true, when: 'Dec 6 at 8:15 PM UTC', site: SITE.origin },
    ]);
  });

  it('never leads off the site', async () => {
    const t = await testApp();
    const odd = await t.post('/password/new', { password: GOOD, next: '//evil.example' });
    expect(odd.headers.get('Location')).toBe('/');
  });

  it('ends every other session, and every code and invitation still unused', async () => {
    const t = await testSignIn();
    const [here, there] = [
      await t.accounts.startSession(1, 'Mac'),
      await t.accounts.startSession(1, 'iPhone'),
    ];
    await t.post('/sign-in/email', { email: OWNER });
    const typed = { current: '', password: GOOD };
    expect(await t.accounts.choosePassword(1, hashToken(here), SITE, typed)).toBeNull();
    expect(await t.accounts.checkSession(here)).not.toBeNull();
    expect(await t.accounts.checkSession(there)).toBeNull();
    expect((await t.post('/sign-in/code', { code: t.sent[0]?.code ?? '' })).status).toBe(422);
  });

  it('works even when word of it cannot be sent, and keeps nothing readable', async () => {
    const t = await testSignIn();
    t.mail.down = true;
    const session = hashToken(await t.accounts.startSession(1, 'Mac'));
    await t.accounts.choosePassword(1, session, SITE, { current: '', password: GOOD });
    expect((await t.post('/sign-in', { email: OWNER, password: GOOD })).status).toBe(303);
    const tables = t.sqlite.prepare("select name from sqlite_master where type = 'table'").pluck().all();
    const everything = tables.map((name) => t.sqlite.prepare(`select * from "${name}"`).all());
    expect(JSON.stringify(everything)).not.toContain('two sugars');
  });
});
