import AxeBuilder from '@axe-core/playwright';
import { type BrowserContext, expect, type Page, test } from '@playwright/test';

export const OWNER = 'owner@example.com';

/**
 * The last code sent to an address, or the link in its invitation (`invitation:` before the
 * address). Only the build made for these tests answers this.
 */
export async function codeFor(page: Page, email = OWNER): Promise<string> {
  let sent = '';
  await expect
    .poll(async () => {
      const res = await page.request.get(`/sign-in/test-code?email=${encodeURIComponent(email)}`);
      sent = await res.text();
      return sent;
    })
    .not.toBe('');
  return sent;
}

/** Asks for a code and types it in, once the page that takes it is there. */
export async function enterCode(page: Page, email = OWNER) {
  await page.getByLabel('Email').fill(email);
  await page.getByRole('button', { name: 'Email a code instead' }).click();
  await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible();
  await page.getByLabel('Code').fill(await codeFor(page, email));
  await page.getByRole('button', { name: 'Sign in' }).click();
}

/**
 * Passes on what a code leads to: a password, the first time only, and then a passkey. Says
 * whether there was a password to pass on.
 */
export async function notNow(page: Page): Promise<boolean> {
  const [password, passkey] = [page.getByLabel('New password'), page.getByText('Skip the code next time')];
  await expect(password.or(passkey)).toBeVisible();
  const offered = await password.isVisible();
  if (offered) await page.getByRole('link', { name: 'Not now' }).click();
  await expect(passkey).toBeVisible();
  await page.getByRole('link', { name: 'Not now' }).click();
  return offered;
}

/**
 * Signs in with an address and the code sent to it, and no password or passkey today.
 * `here` passes on the home screen step, which has tests of its own.
 */
export async function signInWithCode(page: Page, email = OWNER) {
  await page.goto('/sign-in?here');
  await enterCode(page, email);
  await notNow(page);
  await page.waitForURL('/');
}

/**
 * A word to put in the names a spec makes up: the phone, and which try this is. A second
 * try finds what the first one left, so it needs names of its own.
 */
export const tag = () => {
  const { project, retry } = test.info();
  return retry ? `${project.name}${retry}` : project.name;
};

let session: Awaited<ReturnType<BrowserContext['cookies']>> = [];

/**
 * Signs in once and keeps the session for later tests: only five codes are sent in a row.
 * The diary is set to ask for weights and times, so the forms are tested with every row
 * they can have; `newcomer` leaves it as someone new finds it.
 */
export async function signIn(page: Page, next = '/', { newcomer = false } = {}) {
  if (session.length === 0) {
    await signInWithCode(page);
    session = await page.context().cookies();
    if (!newcomer) {
      const res = await page.request.post('/gear/measuring', {
        form: { weights_and_times: '1' },
        headers: { Origin: new URL(page.url()).origin },
        maxRedirects: 0,
      });
      expect(res.status()).toBe(303);
    }
  } else {
    await page.context().addCookies(session);
  }
  await page.goto(next);
}

/** Every page: no accessibility violations, and nothing wider than the phone. */
export async function checkPage(page: Page) {
  // Let transitions settle first: a tile caught mid-fade measures as low contrast.
  // (Polled with evaluate: the app's CSP forbids the string evaluation waitForFunction uses.)
  // Two frames first: on a slow machine a change just made may not have been drawn yet, and
  // a fade that has not started looks the same as one that is over.
  // The header's veil follows the scroll and not the clock, so it is always "running".
  for (let i = 0; i < 100; i += 1) {
    const settled = await page.evaluate<boolean>(
      `new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() =>
        done(document.getAnimations().every((a) =>
          a.timeline !== document.timeline || a.playState !== 'running')))))`,
    );
    if (settled) break;
    await page.waitForTimeout(20);
  }
  // Nothing on the page may break the content security policy (or throw).
  const blocked = (await page.consoleMessages())
    .filter((m) => m.type() === 'error' && /Content Security Policy|Refused to/.test(m.text()))
    .map((m) => m.text().slice(0, 160));
  expect(blocked, 'content security policy violations').toEqual([]);
  expect(
    (await page.pageErrors()).map((e) => e.message),
    'script errors',
  ).toEqual([]);
  const overflow = await page.evaluate<number>('document.documentElement.scrollWidth - window.innerWidth');
  expect(overflow, 'the page scrolls sideways').toBeLessThanOrEqual(0);
  // Playwright's WebKit reports a styled <select> as black on transparent, though it
  // draws it correctly, so axe's contrast check misreads it there. Chromium checks it.
  let axe = new AxeBuilder({ page });
  if (page.context().browser()?.browserType().name() === 'webkit') axe = axe.exclude('.kx-select__control');
  const results = await axe.analyze();
  const summary = results.violations.map(
    (v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`,
  );
  expect(summary, 'accessibility violations').toEqual([]);
}
