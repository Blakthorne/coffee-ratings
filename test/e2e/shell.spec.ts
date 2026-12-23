import { expect, type Page, test } from '@playwright/test';
import { checkPage, signIn } from './support.ts';

// The browser tests share one database, so Home may or may not be empty here; the
// first-run steps themselves are covered by the handler tests.
test('home has its tab bar, with Home current', async ({ page }) => {
  await signIn(page);
  await expect(page.getByRole('heading', { level: 1, name: 'Dialed' })).toBeVisible();
  const nav = page.getByRole('navigation', { name: 'Main' });
  await expect(nav.getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page');
  await checkPage(page);
});

test('Log asks what you are drinking', async ({ page }) => {
  await signIn(page);
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Log' }).click();
  const sheet = page.getByRole('dialog', { name: 'What are you drinking?' });
  await expect(sheet).toBeVisible();
  await expect(sheet.getByRole('link', { name: 'Something at a café' })).toBeVisible();
  await sheet.getByRole('button', { name: 'Cancel' }).click();
  await expect(sheet).toBeHidden();
});

// Opened from an Android home screen, Chrome counts the phone's status bar in 100dvh, though
// the page is drawn below it. A computer does not, so the fault is put in by hand: every
// 100dvh is 58px too many, which is what a Pixel measures. The home screen is real enough: a
// window of its own, which a page can tell from a tab.
test('opened from an Android home screen, nothing is taller than the window', async ({
  page,
  playwright,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'only Chrome on Android does this');
  const miscount = (p: Page) =>
    p.route(/\/assets\/(app|components)\.css/, async (route) => {
      const response = await route.fetch();
      const css = (await response.text()).replaceAll('100dvh', 'calc(100dvh + 58px)');
      await route.fulfill({ response, body: css });
    });
  const spare = (p: Page) =>
    p.evaluate<number>('document.documentElement.scrollHeight - document.documentElement.clientHeight');

  // A page with room to spare. A tab still shows the fault, so the fault really is there.
  await miscount(page);
  await signIn(page, '/nothing-here');
  expect(await spare(page)).toBe(58);

  // With isMobile or a locale, which every context here is given, Playwright opens a tab instead.
  const phone = await playwright.chromium.launchPersistentContext('', {
    isMobile: false,
    locale: undefined,
    channel: 'chromium',
    args: ['--app=data:text/html,'],
  });
  try {
    const [app] = phone.pages();
    if (!app) throw new Error('The app window did not open.');
    await miscount(app);
    await signIn(app, '/nothing-here');
    expect(await app.evaluate("matchMedia('(display-mode: standalone)').matches")).toBe(true);
    expect(await spare(app)).toBe(0);

    // A sheet with more in it than fits keeps its top on the screen, space.2xl below the edge.
    await app.goto('/');
    await app.setViewportSize({ width: 412, height: 240 });
    await app.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Log' }).click();
    const sheet = app.locator('#log-sheet');
    await expect(sheet).toBeVisible();
    await expect.poll(async () => Math.round((await sheet.boundingBox())?.y ?? -1)).toBe(48);
  } finally {
    await phone.close();
  }
});
