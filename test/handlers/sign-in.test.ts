import { describe, expect, it } from 'vitest';
import { invitationEmail } from '../../src/accounts/mail.ts';
import { movableClock, ORIGIN, OWNER, SITE, testApp, testSignIn, words } from '../support/app.ts';

const minutesLater = (minutes: number) =>
  `2026-12-06T${String(20 + Math.floor((15 + minutes) / 60)).padStart(2, '0')}:${String((15 + minutes) % 60).padStart(2, '0')}:00.000Z`;

type SignIn = Awaited<ReturnType<typeof testSignIn>>;
const lastCode = (t: SignIn) => t.sent.at(-1)?.code ?? '';
/** Some other six digits. */
const wrong = (code: string) => String((Number(code) + 1) % 1_000_000).padStart(6, '0');

describe('signing in with a code', () => {
  it('emails a code, takes it, and offers a password and a passkey on the way in', async () => {
    const t = await testSignIn();
    const asked = await t.post('/sign-in/email', { email: ` ${OWNER.toUpperCase()} `, next: '/coffees' });
    expect(asked.status).toBe(303);
    expect(asked.headers.get('Location')).toBe('/sign-in/code?next=%2Fcoffees');
    expect(t.sent).toHaveLength(1);
    expect(t.sent[0]?.to).toBe(OWNER);
    expect(lastCode(t)).toMatch(/^\d{6}$/);
    const code = lastCode(t);
    const res = await t.post('/sign-in/code', {
      code: `${code.slice(0, 3)} ${code.slice(3)}`,
      next: '/coffees',
    });
    const passkeyNext = encodeURIComponent('/passkeys/new?next=%2Fcoffees');
    expect(res.headers.get('Location')).toBe(`/password/new?next=${passkeyNext}`);
    const cookie = res.headers.getSetCookie().find((l) => l.startsWith('dialed_session=')) ?? '';
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
    const session = await t.accounts.checkSession(t.jar.get('dialed_session') ?? '');
    expect(session?.who).toMatchObject({ personId: 1, email: OWNER, isOwner: true });
  });

  it('ties its cookies to this one address on https', async () => {
    const t = await testSignIn({ origin: 'https://coffee.example.com' });
    const asked = await t.post('/sign-in/email', { email: OWNER });
    const res = await t.post('/sign-in/code', { code: lastCode(t) });
    // What a browser demands of a __Host- cookie: Secure, for the whole site, and no Domain.
    for (const [r, name] of [
      [asked, 'dialed_code'],
      [res, 'dialed_session'],
    ] as const) {
      const line = r.headers.getSetCookie().find((l) => l.startsWith(`__Host-${name}=`)) ?? '';
      expect(line, name).toMatch(/; Secure/i);
      expect(line, name).toMatch(/; Path=\/(;|$)/i);
      expect(line, name).not.toMatch(/Domain=/i);
    }
    // One planted without the prefix, as a neighboring site could, is not even looked at.
    const token = t.jar.get('__Host-dialed_session') ?? '';
    const planted = await t
      .newBrowser()
      .request('/sign-in', { headers: { Cookie: `dialed_session=${token}` } });
    expect(planted.status).toBe(200);
    expect((await t.request('/sign-in')).status).toBe(303);
  });

  it('tells a stranger exactly what it tells a friend, and sends nothing', async () => {
    const t = await testSignIn();
    const friend = await t.post('/sign-in/email', { email: OWNER });
    const friendPage = await words(await t.request('/sign-in/code'));
    const other = t.newBrowser();
    const stranger = await other.post('/sign-in/email', { email: 'stranger@example.com' });
    const strangerPage = await words(await other.request('/sign-in/code'));
    expect(stranger.status).toBe(friend.status);
    expect(stranger.headers.get('Location')).toBe(friend.headers.get('Location'));
    expect(strangerPage.replaceAll('stranger@example.com', OWNER)).toBe(friendPage);
    expect(t.sent.map((m) => m.to)).toEqual([OWNER]);
    const guess = await other.post('/sign-in/code', { code: '123456' });
    expect(await words(guess)).toContain("That code didn't match, or it has run out.");
  });

  it('asks again kindly when the address or the code is not one', async () => {
    const t = await testSignIn();
    const blank = await t.post('/sign-in/email', { email: '' });
    expect(blank.status).toBe(422);
    expect(await words(blank)).toContain('Type your email address to get a code.');
    const odd = await words(await t.post('/sign-in/email', { email: 'someone', next: '/coffees' }));
    expect(odd).toContain("That doesn't look like an email address.");
    expect(odd).toContain('aria-invalid="true"');
    expect(odd).toContain('value="/coffees"');
    await t.post('/sign-in/email', { email: OWNER });
    const short = await t.post('/sign-in/code', { code: '12' });
    expect(short.status).toBe(422);
    expect(await words(short)).toContain('Type the six digits from the email.');
  });

  it('takes a code once, and only in the browser that asked for it', async () => {
    const t = await testSignIn();
    await t.post('/sign-in/email', { email: OWNER });
    const flow = t.jar.get('dialed_code') ?? '';
    const other = t.newBrowser();
    await other.post('/sign-in/email', { email: 'stranger@example.com' });
    expect((await other.post('/sign-in/code', { code: lastCode(t) })).status).toBe(422);
    expect((await t.post('/sign-in/code', { code: lastCode(t) })).status).toBe(303);
    const again = t.newBrowser();
    again.jar.set('dialed_code', flow);
    expect((await again.post('/sign-in/code', { code: lastCode(t) })).status).toBe(422);
  });

  it('stops listening after five wrong tries, or ten minutes', async () => {
    const clock = movableClock();
    const t = await testSignIn({ clock });
    await t.post('/sign-in/email', { email: OWNER });
    for (let i = 0; i < 5; i += 1) await t.post('/sign-in/code', { code: wrong(lastCode(t)) });
    expect((await t.post('/sign-in/code', { code: lastCode(t) })).status).toBe(422);
    await t.post('/sign-in/email', { email: OWNER });
    clock.set(minutesLater(11));
    expect((await t.post('/sign-in/code', { code: lastCode(t) })).status).toBe(422);
  });

  it('counts a burst of guesses one by one', async () => {
    const t = await testSignIn();
    await t.post('/sign-in/email', { email: OWNER });
    await Promise.all(
      Array.from({ length: 20 }, () => t.post('/sign-in/code', { code: wrong(lastCode(t)) })),
    );
    const row = await t.db.selectFrom('signInCodes').select('tries').executeTakeFirstOrThrow();
    expect(row.tries).toBe(5);
    expect((await t.post('/sign-in/code', { code: lastCode(t) })).status).toBe(422);
  });

  it('sends five codes in a row at most, twenty a day, and says nothing about it', async () => {
    const clock = movableClock();
    const t = await testSignIn({ clock });
    const burst = await Promise.all(
      Array.from({ length: 12 }, () => t.newBrowser().post('/sign-in/email', { email: OWNER })),
    );
    expect(new Set(burst.map((r) => r.status))).toEqual(new Set([303]));
    expect(t.sent).toHaveLength(5);
    for (const after of [16, 32, 48, 64]) {
      clock.set(minutesLater(after));
      for (let i = 0; i < 6; i += 1) await t.newBrowser().post('/sign-in/email', { email: OWNER });
    }
    expect(t.sent).toHaveLength(20);
  });

  it('never keeps a code or a token where a copy of the database would give it away', async () => {
    const t = await testSignIn();
    await t.post('/sign-in/email', { email: OWNER });
    const code = lastCode(t);
    await t.post('/sign-in/code', { code });
    const everything = JSON.stringify([
      t.sqlite.prepare('select * from sign_in_codes').all(),
      t.sqlite.prepare('select * from sessions').all(),
    ]);
    expect(everything).not.toContain(`"${code}"`);
    expect(everything).not.toContain(t.jar.get('dialed_session'));
  });

  it('offers no passkey to someone who has one, and goes past sign-in when already in', async () => {
    const t = await testSignIn();
    t.sqlite.exec("insert into passkeys (id, person_id, public_key, label) values ('k', 1, x'01', 'iPhone')");
    await t.post('/sign-in/email', { email: OWNER, next: '/places' });
    const res = await t.post(
      '/sign-in/code',
      { code: lastCode(t), next: '/places' },
      { 'HX-Request': 'true' },
    );
    expect(res.status).toBe(200);
    expect(res.headers.get('HX-Redirect')).toBe('/password/new?next=%2Fplaces');
    expect((await t.request('/sign-in?next=/insights')).headers.get('Location')).toBe('/insights');
  });

  it('never leads off the site', async () => {
    const t = await testSignIn();
    for (const next of ['/\t/evil.example', '/\\evil.example', '//evil.example', 'https://evil.example/']) {
      const asked = await t.post('/sign-in/email', { email: 'nobody@example.com', next });
      expect(asked.headers.get('Location'), JSON.stringify(next)).toBe('/sign-in/code');
    }
  });

  it('signs out', async () => {
    const t = await testSignIn();
    await t.post('/sign-in/email', { email: OWNER });
    await t.post('/sign-in/code', { code: lastCode(t) });
    const token = t.jar.get('dialed_session') ?? '';
    const res = await t.post('/sign-out', {});
    expect(res.headers.get('Location')).toBe('/sign-in');
    expect(t.jar.has('dialed_session')).toBe(false);
    expect(await t.accounts.checkSession(token)).toBeNull();
  });
});

describe('coming in by invitation', () => {
  const tokenOf = (link: string | undefined) => new URL(link ?? '').searchParams.get('token') ?? '';

  async function invited(clock = movableClock()) {
    const t = await testSignIn({ clock });
    await t.accounts.invite(1, 'friend@example.com', SITE);
    const link = t.invitations[0]?.link ?? '';
    return { ...t, clock, link, token: tokenOf(link) };
  }

  it('takes one press, once, and offers a password without asking for one', async () => {
    const t = await invited();
    expect(t.invitations[0]).toMatchObject({ to: 'friend@example.com', from: OWNER });
    expect(t.link.startsWith(`${ORIGIN}/sign-in/invitation?token=`)).toBe(true);
    // Mail programs open links to look them over: that must not use it up.
    for (let i = 0; i < 3; i += 1) {
      const page = await words(await t.newBrowser().request(t.link));
      expect(page).toContain("It's for friend@example.com");
      expect(page).toContain('Come in');
      expect(page).not.toContain('assword');
    }
    const res = await t.post('/sign-in/invitation', { token: t.token, tz: 'Europe/Lisbon' });
    expect(res.headers.get('Location')).toBe('/password/new');
    const session = await t.accounts.checkSession(t.jar.get('dialed_session') ?? '');
    expect(session?.who).toMatchObject({ personId: 2, isOwner: false, timeZone: 'Europe/Lisbon' });

    const again = await t.newBrowser().post('/sign-in/invitation', { token: t.token });
    expect(again.status).toBe(422);
    expect(await words(again)).toContain('This invitation has run out');
    expect(await words(await t.newBrowser().request(t.link))).not.toContain('friend@example.com');
  });

  it('runs out after a week, or when a newer one is sent, but a code still works', async () => {
    const t = await invited();
    await t.accounts.inviteAgain(1, 2, SITE);
    expect((await t.post('/sign-in/invitation', { token: t.token })).status).toBe(422);
    t.clock.set('2026-12-13T20:16:00.000Z');
    const newer = tokenOf(t.invitations[1]?.link);
    expect((await t.post('/sign-in/invitation', { token: newer })).status).toBe(422);
    await t.post('/sign-in/email', { email: 'friend@example.com' });
    expect((await t.post('/sign-in/code', { code: lastCode(t) })).status).toBe(303);
  });

  it('is no use to someone let go, or with a made-up link', async () => {
    const t = await invited();
    await t.accounts.letGo(1, 2);
    expect((await t.post('/sign-in/invitation', { token: t.token })).status).toBe(422);
    for (const token of ['', 'made-up']) {
      expect((await t.post('/sign-in/invitation', { token })).status).toBe(422);
      expect((await t.request(`/sign-in/invitation?token=${token}`)).status).toBe(200);
    }
    expect(JSON.stringify(t.sqlite.prepare('select * from invitations').all())).not.toContain(t.token);
  });

  it('reads well as an email, and carries nothing that could run', async () => {
    const link = `${ORIGIN}/sign-in/invitation?token=abc`;
    const email = invitationEmail('o"<b>@example.com', link);
    expect(email.text).toContain(link);
    expect(email.text).toContain(`After that, sign in at ${ORIGIN} with this email address.`);
    expect(email.html).not.toContain('<b>@');
    expect(email.html).toContain(link.replace('&', '&#38;'));
  });
});

describe('sessions', () => {
  it('last thirteen months from when they were last used, renewed at most daily', async () => {
    const clock = movableClock();
    const { accounts } = await testSignIn({ clock });
    const token = await accounts.startSession(1, 'Safari on iPhone');
    expect((await accounts.checkSession(token))?.renewed).toBe(false);
    clock.set('2026-12-08T09:00:00.000Z');
    expect((await accounts.checkSession(token))?.renewed).toBe(true);
    expect((await accounts.checkSession(token))?.renewed).toBe(false);
    clock.set('2028-01-07T09:00:00.000Z');
    expect(await accounts.checkSession(token)).not.toBeNull();
    clock.set('2029-03-01T09:00:00.000Z');
    expect(await accounts.checkSession(token)).toBeNull();
  });

  it('refuse nonsense', async () => {
    const { accounts } = await testSignIn();
    for (const token of ['', 'x', 'y'.repeat(5000)]) expect(await accounts.checkSession(token)).toBeNull();
  });
});

describe('forms from other sites', () => {
  it('are refused on every route of both halves', async () => {
    const [signIn, diary] = [await testSignIn(), await testApp()];
    for (const { app, request } of [signIn, diary]) {
      const routes = app.routes.filter((r) => r.method !== 'GET' && r.method !== 'ALL');
      expect(routes.length).toBeGreaterThan(3);
      for (const r of routes) {
        const path = r.path.replace(/:(\w+)/g, '1');
        const res = await request(path, { method: r.method, headers: { Origin: 'https://evil.example' } });
        expect(res.status, `${r.method} ${r.path}`).toBe(403);
      }
    }
  });

  it('are refused with no origin at all', async () => {
    const { app } = await testSignIn();
    expect((await app.request('/sign-out', { method: 'POST' })).status).toBe(403);
  });
});

describe('the basics', () => {
  it('answers /health without signing in', async () => {
    const { request } = await testSignIn();
    expect(await (await request('/health')).json()).toEqual({ status: 'ok' });
  });

  it('shows where the first cup goes on an empty home', async () => {
    const { request } = await testApp();
    const html = await (await request('/')).text();
    expect(html).toContain('Your first cup goes here');
    expect(html).toContain('class="kx-tabbar"');
  });

  it('shows a friendly page for an address that is not there', async () => {
    const { request } = await testApp();
    const res = await request('/nowhere');
    expect(res.status).toBe(404);
    expect(await res.text()).toContain('This page has wandered off');
  });

  it('gives a new diary the time zone of the device its person signed in on', async () => {
    const { as, db } = await testApp();
    const zone = async () =>
      (await db.selectFrom('settings').select('timeZone').executeTakeFirstOrThrow()).timeZone;
    await as({ timeZone: 'Europe/Lisbon' }).request('/');
    expect(await zone()).toBe('America/New_York');
    await db.updateTable('settings').set({ timeZone: 'UTC' }).execute();
    await as({ timeZone: 'Europe/Lisbon' }).request('/');
    expect(await zone()).toBe('Europe/Lisbon');
  });
});
