import { expect, type Page, test } from '@playwright/test';
import { checkPage, signIn } from './support.ts';

// The milestone's "done when": a repeat cup — tap the bag, nudge the grind, tap a
// rating, save — takes under 20 seconds and no more than six taps. The previous cup's
// "next time" line shows. Each family saves only its own fields (handler tests).
test.describe.configure({ mode: 'serial', timeout: 60_000 });

const tag = () => test.info().project.name;

async function setUp(page: Page) {
  await signIn(page, '/gear/brewers/new');
  await page.getByLabel('Name').fill(`Kalita ${tag()}`);
  await page.getByLabel('Kind').selectOption('pour_over');
  await page.getByRole('button', { name: 'Save brewer' }).click();
  await expect(page.getByText('Brewer saved.')).toBeVisible();
  await page.goto('/gear/grinders/new');
  await page.getByLabel('Name').fill(`Ode ${tag()}`);
  await page.getByRole('radio', { name: 'A number' }).check();
  await page.getByLabel(/^Step/).fill('0.5');
  await page.getByRole('button', { name: 'Save grinder' }).click();
  await expect(page.getByText('Grinder saved.')).toBeVisible();
  await page.goto('/coffees/new');
  await page.getByLabel('Roaster', { exact: true }).fill('Tidewater Coffee');
  await page.getByLabel('Coffee', { exact: true }).fill(`Pink Bourbon ${tag()}`);
  await page.getByLabel("Roaster's notes").fill('peach, rose');
  await page.getByRole('button', { name: 'Save coffee' }).click();
  await expect(page.getByText('Coffee added.')).toBeVisible();
}

test('the first cup of a bag', async ({ page }) => {
  await setUp(page);
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Log' }).click();
  await expect(page.getByRole('heading', { name: 'Log a cup' })).toBeVisible();

  // Choose this test's brewer and grinder: each choice fetches the form again.
  await page.getByRole('button', { name: /^Brewer/ }).click();
  await page
    .getByRole('dialog', { name: 'Brewer' })
    .getByRole('radio', { name: `Kalita ${tag()}` })
    .click();
  await expect(page.getByRole('button', { name: new RegExp(`Brewer.*Kalita ${tag()}`) })).toBeVisible();
  const grinder = page.getByLabel('Grinder', { exact: true });
  if (await grinder.count()) {
    await grinder.selectOption({ label: `Ode ${tag()}` });
    await expect(page.locator('label[for="f-grind"]')).toContainText(`Ode ${tag()}`);
  }

  await page.getByRole('textbox', { name: /^Grind/ }).fill('5.5');
  await page.getByRole('radio', { name: '8', exact: true }).check();
  await page.getByRole('checkbox', { name: 'peach' }).check();
  await page.getByLabel('Next time').fill('Half a step finer.');
  await checkPage(page);
  await page.getByRole('button', { name: 'Save cup' }).click();
  await expect(page.getByText('Saved. Enjoy the cup!')).toBeVisible();
});

test('a repeat cup takes six taps or fewer, in under 20 seconds', async ({ page }) => {
  await signIn(page, '/');
  let taps = 0;
  const tap = async (fn: () => Promise<void>) => {
    taps += 1;
    await fn();
  };
  const started = Date.now();
  await tap(() =>
    page
      .getByRole('link', { name: new RegExp(`Pink Bourbon ${tag()}`) })
      .first()
      .click(),
  );
  await expect(page.getByText('Half a step finer.')).toBeVisible();
  await expect(page.getByRole('textbox', { name: /^Grind/ })).toHaveValue('5.5');
  await tap(() => page.getByRole('button', { name: 'Finer grind' }).click());
  await expect(page.getByRole('textbox', { name: /^Grind/ })).toHaveValue('5.0');
  await tap(() => page.getByRole('radio', { name: '9', exact: true }).check());
  await tap(() => page.getByRole('button', { name: 'Save cup' }).click());
  await expect(page.getByText('Saved. Enjoy the cup!')).toBeVisible();
  expect(taps).toBeLessThanOrEqual(6);
  expect(Date.now() - started).toBeLessThan(20_000);
  await checkPage(page);
});

test("the coffee's page shows its history, best cup first to the eye", async ({ page }) => {
  await signIn(page, '/coffees');
  await page.getByRole('link', { name: new RegExp(`Pink Bourbon ${tag()}`) }).click();
  await expect(page.getByText('Best', { exact: true }).first()).toBeVisible();
  await expect(page.getByText('Next time: Half a step finer.')).toBeVisible();
  await checkPage(page);
  await page.locator('a.kx-history__row--best').click();
  await expect(page.getByRole('button', { name: 'More' })).toBeVisible();
  await checkPage(page);
});
