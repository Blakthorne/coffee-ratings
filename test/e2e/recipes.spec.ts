import { expect, test } from '@playwright/test';
import { checkPage, signIn } from './support.ts';

// The milestone's "done when": a new bag can start from "Hoffmann 1-cup V60".
test.describe.configure({ mode: 'serial', timeout: 60_000 });

const tag = () => test.info().project.name;
const recipe = () => `Hoffmann 1-cup ${tag()}`;

test('save a cup as a recipe', async ({ page }) => {
  await signIn(page, '/gear/brewers/new');
  await page.getByLabel('Name').fill(`Clever ${tag()}`);
  await page.getByLabel('Kind').selectOption('immersion');
  await page.getByRole('button', { name: 'Save brewer' }).click();
  await expect(page.getByText('Brewer saved.')).toBeVisible();

  await page.goto('/coffees/new');
  await page.getByLabel('Roaster', { exact: true }).fill('Tidewater Coffee');
  await page.getByLabel('Coffee', { exact: true }).fill(`La Esperanza ${tag()}`);
  await page.getByRole('button', { name: 'Save coffee' }).click();
  await expect(page.getByText('Coffee added.')).toBeVisible();
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Log' }).click();
  await page.getByRole('button', { name: /^Brewer/ }).click();
  await page
    .getByRole('dialog', { name: 'Brewer' })
    .getByRole('radio', { name: `Clever ${tag()}` })
    .click();
  await expect(page.getByRole('button', { name: new RegExp(`Brewer.*Clever ${tag()}`) })).toBeVisible();
  await page.getByRole('textbox', { name: /^Dose/ }).fill('15.0');
  await page.getByRole('textbox', { name: /^Water/ }).fill('250');
  const grind = page.getByRole('textbox', { name: /^Grind/ });
  if (await grind.count()) await grind.fill('');
  await page.getByRole('radio', { name: '9', exact: true }).check();
  await page.getByRole('button', { name: 'Save cup' }).click();
  await expect(page.getByText('Saved. Enjoy the cup!')).toBeVisible();

  await page.locator('a.kx-history__row').first().click();
  await page.getByRole('button', { name: 'More' }).click();
  await page
    .getByRole('dialog', { name: 'This cup' })
    .getByRole('link', { name: 'Save as a recipe' })
    .click();
  await page.getByLabel('Name').fill(recipe());
  await checkPage(page);
  await page.getByRole('button', { name: 'Save recipe' }).click();
  await expect(page.getByText('Recipe saved.')).toBeVisible();
});

test('a new bag starts from the recipe', async ({ page }) => {
  await signIn(page, '/coffees/new?then=cup');
  await page.getByLabel('Roaster', { exact: true }).fill('Tidewater Coffee');
  await page.getByLabel('Coffee', { exact: true }).fill(`New bag ${tag()}`);
  await page.getByRole('button', { name: 'Save and log a cup' }).click();
  await expect(page.getByRole('heading', { name: 'Log a cup' })).toBeVisible();
  await page.getByRole('button', { name: /^Brewer/ }).click();
  await page
    .getByRole('dialog', { name: 'Brewer' })
    .getByRole('radio', { name: `Clever ${tag()}` })
    .click();
  await page.getByRole('button', { name: /^Recipe/ }).click();
  await page.getByRole('dialog', { name: 'Recipe' }).getByRole('radio', { name: recipe() }).click();
  await expect(page.getByText(`Picked up from ${recipe()}.`)).toBeVisible();
  await expect(page.getByRole('textbox', { name: /^Dose/ })).toHaveValue('15.0');
  await expect(page.getByRole('textbox', { name: /^Water/ })).toHaveValue('250');
  await checkPage(page);
  await page.getByRole('button', { name: 'Save cup' }).click();
  await expect(page.getByText('Saved. Enjoy the cup!')).toBeVisible();
});
