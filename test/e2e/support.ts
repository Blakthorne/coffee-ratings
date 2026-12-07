import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

export const PASSWORD = 'correct horse battery';

export async function signIn(page: Page, next = '/') {
  await page.goto(`/sign-in?next=${encodeURIComponent(next)}`);
  if (!page.url().includes('/sign-in')) return;
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL((url) => !url.pathname.startsWith('/sign-in'));
}

/** Every page: no accessibility violations, and nothing wider than the phone. */
export async function checkPage(page: Page) {
  // Let transitions settle first: a tile caught mid-fade measures as low contrast.
  // (Polled with evaluate: the app's CSP forbids the string evaluation waitForFunction uses.)
  for (let i = 0; i < 100; i += 1) {
    const settled = await page.evaluate<boolean>(
      'document.getAnimations().every((a) => a.playState !== "running")',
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
