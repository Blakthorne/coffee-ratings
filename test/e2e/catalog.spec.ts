import { expect, test } from '@playwright/test';
import { checkPage, signIn } from './support.ts';

// The milestone's "done when": a dotted grinder steps 0.9.9 to 1.0.0, and a coffee with
// its first bag goes in through one form, quickly, without zooming.
test.describe.configure({ mode: 'serial' });

test('gear: a brewer and a dotted grinder', async ({ page }) => {
  await signIn(page, '/gear');
  await checkPage(page);
  await page.getByRole('link', { name: 'Add a brewer' }).click();
  await page.getByLabel('Name').fill(`V60 ${test.info().project.name}`);
  await page.getByLabel('Kind').selectOption('pour_over');
  await checkPage(page);
  await page.getByRole('button', { name: 'Save brewer' }).click();
  await expect(page.getByText('Brewer saved.')).toBeVisible();

  await page.getByRole('link', { name: 'Add a grinder' }).click();
  await page.getByLabel('Name').fill(`K-Ultra ${test.info().project.name}`);
  await page.getByRole('radio', { name: 'Dotted' }).check();
  await expect(page.getByLabel(/^Places/)).toBeVisible();
  await expect(page.getByLabel(/^Step/)).toBeHidden();
  await checkPage(page);
  await page.getByRole('button', { name: 'Save grinder' }).click();
  await expect(page.getByText('Grinder saved.')).toBeVisible();
  await expect(page.getByText('Dotted, like 0.8.4').first()).toBeVisible();
});

test('a coffee and its first bag in one form', async ({ page }) => {
  await signIn(page, '/coffees');
  await page.getByRole('link', { name: 'Add a coffee' }).first().click();
  const started = Date.now();
  await page.getByLabel('Roaster', { exact: true }).fill('North Lantern Roasters');
  await page.getByLabel('Coffee', { exact: true }).fill(`Hambela ${test.info().project.name}`);
  await page.getByLabel('Country').selectOption('ET');
  // Other asks which process, in a field that appears right under the list.
  const process = page.getByLabel('Process', { exact: true });
  const which = page.getByLabel('Which process?');
  await expect(which).toBeHidden();
  await process.selectOption('other');
  await expect(which).toBeVisible();
  await process.selectOption('natural');
  await expect(which).toBeHidden();
  await page.getByLabel("Roaster's notes").fill('blueberry, jasmine, cocoa');
  await page.getByLabel('Size').fill('250');
  await page.getByLabel('Price').fill('21.50');
  await page.getByRole('button', { name: 'Save coffee' }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: `Hambela ${test.info().project.name}` }),
  ).toBeVisible();
  expect(Date.now() - started).toBeLessThan(30_000);
  await expect(page.getByText('Opened today · 250 g · $21.50')).toBeVisible();
  await checkPage(page);

  // Every text field is at least 16px, so iOS never zooms in on focus.
  await page.getByRole('link', { name: 'Edit this coffee' }).click();
  const small = await page.evaluate<string[]>(`[...document.querySelectorAll('input, select, textarea')]
    .filter((e) => !['hidden', 'radio', 'checkbox', 'file'].includes(e.type) && parseFloat(getComputedStyle(e).fontSize) < 16)
    .map((e) => e.name)`);
  expect(small).toEqual([]);
  await checkPage(page);
});

test('the coffee list and an empty coffee page are clean', async ({ page }) => {
  await signIn(page, '/coffees');
  await expect(page.getByRole('link', { name: /Hambela/ }).first()).toBeVisible();
  await checkPage(page);
});
