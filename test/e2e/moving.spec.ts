import { expect, type Page, test } from '@playwright/test';
import { signIn } from './support.ts';

// Moving between screens (design/foundations/motion.md): every page load on the site is
// a view transition, and public/transitions.js marks how the two pages relate so the CSS
// can show it. Both phones' browsers run view transitions, so each move is checked by
// the kind it was given. The motion itself is CSS and is not measured here.
test.describe.configure({ mode: 'serial', timeout: 60_000 });

const tag = () => test.info().project.name;

// Records, on each page, whether it arrived by a view transition and what kind of move
// it was marked as (none means the fade-through used for tabs). Written as page source,
// like the other specs' page scripts: the tests are typed without the browser's types.
const WATCH_MOVES = `
  window.addEventListener('pagereveal', (e) => {
    if (!e.viewTransition) { window.kxMove = 'no transition'; return; }
    e.viewTransition.ready.then(
      () => { window.kxMove = document.documentElement.dataset.kxNav || 'fade'; },
      () => { window.kxMove = 'skipped'; },
    );
  });`;

async function watchMoves(page: Page) {
  await page.addInitScript({ content: WATCH_MOVES });
}

const move = (page: Page) => expect.poll(() => page.evaluate<string>("window.kxMove || 'waiting'"));

test('each move between screens says how the two pages relate', async ({ page }) => {
  await watchMoves(page);
  await signIn(page, '/coffees');
  const nav = page.getByRole('navigation', { name: 'Main' });

  // A form rises over the list, and drops away on save.
  await page.getByRole('banner').getByRole('link', { name: 'Add a coffee' }).click();
  await expect(page.getByRole('heading', { name: 'Add a coffee' })).toBeVisible();
  await move(page).toBe('rise');
  await page.getByLabel('Roaster', { exact: true }).fill('Lantern Works');
  await page.getByLabel('Coffee', { exact: true }).fill(`Moving Natural ${tag()}`);
  await page.getByRole('button', { name: 'Save coffee' }).click();
  await expect(page.getByText('Coffee added.')).toBeVisible();
  await move(page).toBe('drop');

  // Up a level, then down again.
  await page.getByRole('link', { name: 'Back to Coffees' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Coffees' })).toBeVisible();
  await move(page).toBe('back');
  await page.getByRole('link', { name: new RegExp(`Moving Natural ${tag()}`) }).click();
  await expect(page.getByRole('heading', { name: `Moving Natural ${tag()}` })).toBeVisible();
  await move(page).toBe('deeper');

  // Another tab fades through, and its marker is the only one in the bar.
  await nav.getByRole('link', { name: 'Places' }).click();
  await expect(nav.getByRole('link', { name: 'Places' })).toHaveAttribute('aria-current', 'page');
  await move(page).toBe('fade');
  await expect(nav.locator('.kx-tabbar__marker')).toHaveCount(1);
  await expect(nav.getByRole('link', { name: 'Places' }).locator('.kx-tabbar__marker')).toHaveCount(1);
});

test("a saved cup's row is lit while its toast shows", async ({ page }) => {
  await signIn(page, '/gear/brewers/new');
  await page.getByLabel('Name').fill(`Hario Switch ${tag()}`);
  await page.getByLabel('Kind').selectOption('pour_over');
  await page.getByRole('button', { name: 'Save brewer' }).click();
  await expect(page.getByText('Brewer saved.')).toBeVisible();

  await page.goto('/coffees/new');
  await page.getByLabel('Roaster', { exact: true }).fill('Lantern Works');
  await page.getByLabel('Coffee', { exact: true }).fill(`Lit Washed ${tag()}`);
  await page.getByRole('switch', { name: /Opened today/ }).check();
  await page.getByRole('button', { name: 'Save coffee' }).click();
  await expect(page.getByText('Coffee added.')).toBeVisible();

  // From the coffee's page, Log goes straight to its cup form, and Save comes back here.
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Log' }).click();
  await expect(page.getByRole('heading', { name: 'Log a cup' })).toBeVisible();
  await page.getByRole('button', { name: /^Brewer/ }).click();
  await page
    .getByRole('dialog', { name: 'Brewer' })
    .getByRole('radio', { name: `Hario Switch ${tag()}` })
    .click();
  await expect(page.getByRole('button', { name: new RegExp(`Brewer.*Hario Switch ${tag()}`) })).toBeVisible();
  await page.getByRole('radio', { name: '7', exact: true }).check();
  await page.getByRole('button', { name: 'Save cup' }).click();

  const toast = page.getByRole('status').filter({ hasText: 'Saved. Enjoy the cup!' });
  await expect(toast).toBeVisible();
  const saved = await toast.getAttribute('data-saved');
  expect(saved).toMatch(/^\/cups\/\d+$/);
  const lit = page.locator('a[data-lit]');
  await expect(lit).toHaveCount(1);
  await expect(lit).toHaveAttribute('href', saved ?? '');
  // The address keeps neither key, so a reload shows no toast and lights nothing.
  await expect(page).not.toHaveURL(/done=|saved=/);
  // The row lets go when the toast leaves.
  await expect(lit).toHaveCount(0, { timeout: 10_000 });
});
