import { expect, test } from '@playwright/test';
import { checkPage, signIn } from './support.ts';

// The milestone's "done when": "What did I think of that Kenyan, and what grind worked?"
// is answered in a few taps. Also: finishing a bag asks for the verdict.
test.describe.configure({ mode: 'serial', timeout: 60_000 });

const tag = () => test.info().project.name;
const name = () => `Kiamabara ${tag()}`;

test('finishing a bag asks for a verdict', async ({ page }) => {
  await signIn(page, '/gear/brewers/new');
  await page.getByLabel('Name').fill(`Origami ${tag()}`);
  await page.getByLabel('Kind').selectOption('pour_over');
  await page.getByRole('button', { name: 'Save brewer' }).click();
  await expect(page.getByText('Brewer saved.')).toBeVisible();

  await page.goto('/coffees/new');
  await page.getByLabel('Roaster', { exact: true }).fill('North Lantern Roasters');
  await page.getByLabel('Coffee', { exact: true }).fill(name());
  await page.getByLabel('Country').selectOption('KE');
  await page.getByLabel('Process', { exact: true }).selectOption('washed');
  await page.getByRole('button', { name: 'Save coffee' }).click();
  await expect(page.getByText('Coffee added.')).toBeVisible();

  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Log' }).click();
  await page.getByRole('button', { name: /^Brewer/ }).click();
  await page
    .getByRole('dialog', { name: 'Brewer' })
    .getByRole('radio', { name: `Origami ${tag()}` })
    .click();
  await expect(page.getByRole('button', { name: new RegExp(`Brewer.*Origami ${tag()}`) })).toBeVisible();
  const grind = page.getByRole('textbox', { name: /^Grind/ });
  if (await grind.count()) await grind.fill('');
  await page.getByRole('radio', { name: '9', exact: true }).check();
  await page.getByRole('button', { name: 'Save cup' }).click();
  await expect(page.getByText('Saved. Enjoy the cup!')).toBeVisible();

  await page
    .getByRole('link', { name: 'Bags' })
    .or(page.locator('a[href^="/bags/"]').first())
    .first()
    .click();
  await page.getByRole('button', { name: 'Finish this bag' }).click();
  await expect(page.getByRole('heading', { name: 'Your verdict' })).toBeVisible();
  await expect(page.getByText('Bag finished.')).toBeVisible();
  await checkPage(page);
  await page.getByRole('radio', { name: '8', exact: true }).check();
  await page.getByRole('checkbox', { name: '+ ½' }).check();
  await page.getByRole('radio', { name: 'Yes' }).check();
  await page.getByLabel('Notes').fill('Blackcurrant for days.');
  await page.getByRole('button', { name: 'Save verdict' }).click();
  await expect(page.getByText('Verdict saved.')).toBeVisible();
  await expect(page.getByText('Buy again', { exact: true })).toBeVisible();
});

test('"what did I think of that Kenyan?" in a few taps', async ({ page }) => {
  await signIn(page, '/');
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Coffees' }).click();
  await page.getByRole('searchbox', { name: 'Search coffees' }).fill('kenya');
  const result = page.locator('#coffee-results').getByRole('link', { name: new RegExp(name()) });
  await expect(result).toBeVisible();
  await expect(page).toHaveURL(/q=kenya/);
  await checkPage(page);
  await result.click();
  await expect(page.locator('.kx-label__verdict dd')).toHaveText('8.5');
  await expect(page.getByText('Blackcurrant for days.')).toBeVisible();
  await expect(page.locator('.kx-history__row').first()).toBeVisible();
});

test('filter chips narrow the list', async ({ page }) => {
  await signIn(page, '/coffees');
  await page.getByRole('checkbox', { name: 'Buy again' }).check();
  await expect(page).toHaveURL(/show=again/);
  await expect(page.locator('#coffee-results').getByRole('link', { name: new RegExp(name()) })).toBeVisible();
  await checkPage(page);
});
