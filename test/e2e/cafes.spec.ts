import { expect, test } from '@playwright/test';
import { checkPage, signIn } from './support.ts';

// The milestone's "done when": a café cup takes four taps from recent places, and never
// appears in a dial-in table (the handler tests check the history).
test.describe.configure({ mode: 'serial', timeout: 60_000 });

const place = () => `Corner Counter ${test.info().project.name}`;

test('the first cup at a new café', async ({ page }) => {
  await signIn(page, '/');
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Log' }).click();
  await page
    .getByRole('dialog', { name: 'What are you drinking?' })
    .getByRole('link', { name: 'Something at a café' })
    .click();
  await expect(page.getByRole('heading', { name: 'Log a café cup' })).toBeVisible();
  await page.getByRole('textbox', { name: /new place|^Place/ }).fill(place());
  await page.getByLabel('Drink', { exact: true }).selectOption('cortado');
  await page.getByLabel('Milk', { exact: true }).selectOption('oat');
  await checkPage(page);
  await page.getByRole('button', { name: 'Save cup' }).click();
  await expect(page.getByText('Saved. Enjoy the cup!')).toBeVisible();
});

test('a café cup in four taps from recent places', async ({ page }) => {
  await signIn(page, '/');
  let taps = 0;
  const tap = async (fn: () => Promise<void>) => {
    taps += 1;
    await fn();
  };
  await tap(() => page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Log' }).click());
  await tap(() =>
    page
      .getByRole('dialog', { name: 'What are you drinking?' })
      .getByRole('link', { name: 'Something at a café' })
      .click(),
  );
  await expect(page.getByRole('button', { name: new RegExp(`Place.*${place()}`) })).toBeVisible();
  await expect(page.getByLabel('Drink', { exact: true })).toHaveValue('cortado');
  await tap(() => page.getByRole('radio', { name: '8', exact: true }).check());
  await tap(() => page.getByRole('button', { name: 'Save cup' }).click());
  await expect(page.getByText('Saved. Enjoy the cup!')).toBeVisible();
  expect(taps).toBeLessThanOrEqual(4);
});

test('places list the café and its cups', async ({ page }) => {
  await signIn(page, '/places');
  await page
    .getByRole('link', { name: new RegExp(place()) })
    .first()
    .click();
  await expect(page.getByText('Cups here')).toBeVisible();
  await expect(page.locator('main').getByText('Cortado').first()).toBeVisible();
  await checkPage(page);
  await page.getByRole('link', { name: 'Edit this place' }).click();
  await page.getByRole('switch', { name: 'Favorite' }).check();
  await page.getByRole('button', { name: 'Save place' }).click();
  await expect(page.getByText('Place saved.')).toBeVisible();
  await page.goto('/places');
  await expect(page.getByRole('heading', { name: 'Favorites' })).toBeVisible();
  await checkPage(page);
});
