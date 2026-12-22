import { expect, type Page, test } from '@playwright/test';
import { checkPage, signIn } from './support.ts';

// Someone new, from an empty diary to a first cup at home without leaving the way there,
// and the switch under Gear. It needs a diary with nothing in it, so it has a part of its
// own (scripts/e2e.sh); a second try starts from what the first one left.
test.describe.configure({ mode: 'serial', timeout: 60_000 });

const weights = (page: Page) => page.getByRole('switch', { name: /Weights and times/ });
const dose = (page: Page) => page.getByRole('textbox', { name: /^Dose/ });

test('a first cup at home, from nothing', async ({ page }) => {
  test.skip(test.info().retry > 0, 'the diary is not empty any more');
  await signIn(page, '/', { newcomer: true });
  await expect(page.getByText('Your first cup goes here')).toBeVisible();
  await checkPage(page);
  await page.locator('main').getByRole('link', { name: 'Log a cup' }).click();
  const sheet = page.getByRole('dialog', { name: 'What are you drinking?' });
  await expect(sheet).toBeVisible();
  await checkPage(page);
  await sheet.getByRole('link', { name: 'Something at home' }).click();

  await expect(page.getByText('First, what do you make your coffee with?')).toBeVisible();
  await expect(weights(page)).not.toBeChecked();
  await page.getByLabel('Name').fill('Mr. Coffee');
  await page.getByLabel('Kind').selectOption({ label: 'Drip machine' });
  await checkPage(page);
  await page.getByRole('button', { name: 'Save and add your coffee' }).click();

  await page.getByLabel('Roaster', { exact: true }).fill('Folgers');
  await page.getByLabel('Coffee', { exact: true }).fill('Classic Roast');
  await page.getByRole('button', { name: 'Save and log a cup' }).click();

  await expect(page.getByRole('heading', { name: 'Log a cup' })).toBeVisible();
  await expect(page.getByLabel('Milk', { exact: true })).toBeVisible();
  await expect(dose(page)).toHaveCount(0);
  await checkPage(page);
  await page.getByRole('radio', { name: '7', exact: true }).check();
  await page.getByRole('button', { name: 'Save cup' }).click();
  await expect(page.getByText('Saved. Enjoy the cup!')).toBeVisible();
  await expect(page.getByText('Recent cups')).toBeVisible();
  await expect(page.getByText('Your first cup goes here')).toBeHidden();

  // The coffee's page has no numbers to line up, and no column of dashes.
  await page.goto('/coffees/1');
  await expect(page.locator('.kx-history__head')).toHaveText('BrewerRating');
  await checkPage(page);
});

test('the switch under Gear works as soon as it is flipped', async ({ page }) => {
  await signIn(page, '/cups/new?bag=1', { newcomer: true });
  const before = await dose(page).count();
  await page.goto('/gear');
  await checkPage(page);
  const saved = page.waitForResponse((r) => r.url().endsWith('/gear/measuring'));
  await weights(page).click();
  expect((await saved).status()).toBe(204);
  await expect(page).toHaveURL('/gear');
  await page.goto('/cups/new?bag=1');
  await expect(dose(page)).toHaveCount(before ? 0 : 1);
});

test('the switch goes back when Dialed cannot be reached', async ({ page, context }) => {
  await signIn(page, '/gear', { newcomer: true });
  const was = await weights(page).isChecked();
  // Once through, so what it goes back to is what was saved last, not how the page began.
  const saved = page.waitForResponse((r) => r.url().endsWith('/gear/measuring'));
  await weights(page).click();
  await saved;
  await context.setOffline(true);
  await weights(page).click();
  await expect(page.getByText('the switch is back where it was')).toBeVisible();
  await expect(weights(page)).toBeChecked({ checked: !was });
  await context.setOffline(false);
  await weights(page).click();
  await expect(page.getByText('the switch is back where it was')).toBeHidden();
  await expect(weights(page)).toBeChecked({ checked: was });
});
