import { describe, expect, it } from 'vitest';
import { movableClock, OWNER, SITE, testApp, testSignIn, words } from '../support/app.ts';

const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 27_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)';
const ANDROID = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko)';
/** A browser's version, put together here because written out it looks like an IP address. */
const v = (major: number) => [major, 0, 0, 0].join('.');
const PHONES = {
  safari: `${IPHONE} Version/27.0 Mobile/15E148 Safari/604.1`,
  chromeOnIPhone: `${IPHONE} CriOS/${v(158)} Mobile/15E148 Safari/604.1`,
  iPhoneHomeScreen: `${IPHONE} Mobile/15E148`,
  insideAnotherIPhoneApp: `${IPHONE} Mobile/15E148 Instagram ${v(400)}`,
  chrome: `${ANDROID} Chrome/${v(158)} Mobile Safari/537.36`,
  samsung: `${ANDROID} SamsungBrowser/30.0 Chrome/${v(150)} Mobile Safari/537.36`,
  edgeOnAndroid: `${ANDROID} Chrome/${v(158)} Mobile Safari/537.36 EdgA/${v(158)}`,
  insideAnotherAndroidApp: `${ANDROID} Version/4.0 Chrome/${v(158)} Mobile Safari/537.36`,
  mac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Safari/605.1.15',
};
const on = (phone: keyof typeof PHONES) => ({ 'User-Agent': PHONES[phone] });

const BEFORE = 'Before you sign in';

describe('the home screen step on an iPhone', () => {
  it('comes before signing in, until it is passed on', async () => {
    const t = await testSignIn();
    const see = async (path: string) => words(await t.request(path, { headers: on('safari') }));
    const step = await see('/sign-in?next=%2Fcoffees');
    expect(step).toContain(BEFORE);
    expect(step).toContain('href="/sign-in?next=%2Fcoffees&amp;here"');
    // Only looking does not count as passing on it.
    expect(await see('/sign-in')).toContain(BEFORE);

    const passed = await see('/sign-in?next=%2Fcoffees&here');
    expect(passed).toContain('Email a code');
    expect(passed).toContain('value="/coffees"');
    expect(await see('/sign-in')).toContain('Email a code');
  });

  it('comes after an invitation instead, until it is passed on', async () => {
    const t = await testSignIn({ clock: movableClock() });
    await t.accounts.invite(1, 'friend@example.com', SITE);
    const link = t.invitations[0]?.link ?? '';
    const see = async (path: string) => words(await t.request(path, { headers: on('safari') }));
    expect(await see('/sign-in/invitation?token=made-up')).toContain('This invitation has run out');
    expect(await see(link)).toContain("It's for friend@example.com");
    const token = new URL(link).searchParams.get('token') ?? '';
    const res = await t.post('/sign-in/invitation', { token }, on('safari'));
    expect(res.headers.get('Location')).toBe('/password/new?next=%2Fhome-screen');

    // The step itself is a page of their diary, now that they are in.
    const diary = await testApp();
    const look = (path: string) => diary.request(path, { headers: on('safari') });
    const step = await words(await look('/home-screen'));
    expect(step).toContain('Tap Add to Home Screen');
    expect(step).toContain("You'll sign in once more there, with a code sent to your email.");
    expect(step).toContain('href="/home-screen?next=%2F&amp;here"');
    expect(diary.jar.has('dialed_home_screen')).toBe(false);
    await diary.post('/settings/password', { password: 'two sugars' });
    expect(await words(await look('/home-screen'))).toContain('with the password you just chose.');
    const passed = await look('/home-screen?next=%2Fcoffees&here');
    expect(passed.headers.get('Location')).toBe('/coffees');
    expect(diary.jar.has('dialed_home_screen')).toBe(true);
  });

  it('shows in any browser with a Share button, and nowhere else', async () => {
    for (const phone of Object.keys(PHONES) as (keyof typeof PHONES)[]) {
      const t = await testSignIn();
      const page = await words(await t.request('/sign-in', { headers: on(phone) }));
      expect(page.includes(BEFORE), phone).toBe(phone === 'safari' || phone === 'chromeOnIPhone');
    }
  });

  it('is behind someone already signed in', async () => {
    const t = await testSignIn();
    await t.post('/sign-in/email', { email: OWNER });
    await t.post('/sign-in/code', { code: t.sent[0]?.code ?? '' });
    const res = await t.request('/sign-in?next=/places', { headers: on('safari') });
    expect(res.headers.get('Location')).toBe('/places');
  });
});

/** Where a code leads: a password and a passkey are offered, in that order, before `next`. */
const offers = (next: string) => {
  const passkey = next === '/' ? '/passkeys/new' : `/passkeys/new?next=${encodeURIComponent(next)}`;
  return `/password/new?next=${encodeURIComponent(passkey)}`;
};

describe('the home screen step on Android', () => {
  async function codeOn(phone: keyof typeof PHONES, next: string, jar: Record<string, string> = {}) {
    const t = await testSignIn();
    for (const [name, value] of Object.entries(jar)) t.jar.set(name, value);
    await t.post('/sign-in/email', { email: OWNER, next }, on(phone));
    const res = await t.post('/sign-in/code', { code: t.sent[0]?.code ?? '', next }, on(phone));
    return res.headers.get('Location');
  }

  it('comes after the password and the passkey, on the way to the page asked for', async () => {
    expect(await codeOn('chrome', '/coffees')).toBe(offers('/home-screen?next=%2Fcoffees'));
    expect(await codeOn('chrome', '/')).toBe(offers('/home-screen'));
    expect(await codeOn('chrome', '/home-screen')).toBe(offers('/home-screen'));
  });

  it('is left out where Chrome could not do it, or once it has been offered', async () => {
    for (const phone of ['samsung', 'edgeOnAndroid', 'insideAnotherAndroidApp', 'safari', 'mac'] as const) {
      expect(await codeOn(phone, '/'), phone).toBe(offers('/'));
    }
    expect(await codeOn('chrome', '/', { dialed_home_screen: '1' })).toBe(offers('/'));
  });

  it('comes after an invitation too', async () => {
    const t = await testSignIn({ clock: movableClock() });
    await t.accounts.invite(1, 'friend@example.com', SITE);
    const link = t.invitations[0]?.link ?? '';
    expect(await words(await t.request(link, { headers: on('chrome') }))).toContain('Come in');
    const token = new URL(link).searchParams.get('token') ?? '';
    const res = await t.post('/sign-in/invitation', { token }, on('chrome'));
    expect(res.headers.get('Location')).toBe('/password/new?next=%2Fhome-screen');
  });

  it('leads on to the page asked for, never off the site, and is remembered', async () => {
    const { request } = await testApp();
    const res = await request('/home-screen?next=%2Fcoffees', { headers: on('chrome') });
    expect(res.headers.getSetCookie().join()).toMatch(/dialed_home_screen=1;.*HttpOnly/i);
    const page = await words(res);
    expect(page).toContain('Install Dialed');
    expect(page).toContain('data-onward="/coffees"');
    for (const next of ['//evil.example', 'https://evil.example/', 'javascript:alert(1)']) {
      const odd = await request(`/home-screen?next=${encodeURIComponent(next)}`, { headers: on('chrome') });
      expect(await words(odd), next).toContain('data-onward="/"');
    }
    const elsewhere = await request('/home-screen?next=%2Fcoffees', { headers: on('mac') });
    expect(elsewhere.headers.get('Location')).toBe('/coffees');
  });
});
