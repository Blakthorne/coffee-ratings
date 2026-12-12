import { expect, type Page, test } from '@playwright/test';
import sharp from 'sharp';
import { checkPage, signIn } from './support.ts';

// Dialed on a phone behaves like an app, not a page in a browser (design/patterns/
// navigation.md, and the Page header and Sheet components): the header stays, Back steps
// back, a saved form leaves no trace, sheets follow a finger, and the current tab goes
// to the top. Also here, because they arrived with it: a photo of the bag when a coffee
// is added, a coffee bought again becoming a new bag, and a verdict for each bag.
test.describe.configure({ mode: 'serial', timeout: 60_000 });

const tag = () => test.info().project.name;
const coffee = () => `Native Washed ${tag()}`;
const brewer = () => `Native V60 ${tag()}`;

const path = (page: Page) => new URL(page.url()).pathname;
/** How much of the header's veil is showing: "0" at rest, "1" once the page is under it. */
const veil = (page: Page) =>
  page.evaluate<string>("getComputedStyle(document.querySelector('.kx-header'), '::before').opacity");
const scrollY = (page: Page) => page.evaluate<number>('Math.round(window.scrollY)');

/** A short screen, so that any page has something to scroll. */
async function shortScreen(page: Page, height = 480) {
  const size = page.viewportSize();
  await page.setViewportSize({ width: size?.width ?? 390, height });
}

async function openCoffee(page: Page) {
  await signIn(page, '/coffees');
  await page
    .getByRole('link', { name: new RegExp(coffee()) })
    .first()
    .click();
  await expect(page.getByRole('heading', { level: 1, name: coffee() })).toBeVisible();
}

test('adding a coffee starts with a photo of the bag', async ({ page }) => {
  await signIn(page, '/gear/brewers/new');
  await page.getByLabel('Name').fill(brewer());
  await page.getByLabel('Kind').selectOption('pour_over');
  await page.getByRole('button', { name: 'Save brewer' }).click();
  await expect(page.getByText('Brewer saved.')).toBeVisible();

  await page.goto('/coffees/new');
  // A form closes with the X; it never shows the Back arrow.
  const header = page.locator('.kx-header');
  await expect(header.locator('.kx-icon--close')).toHaveCount(1);
  await expect(header.locator('.kx-icon--back')).toHaveCount(0);
  // Photos lead the form.
  await expect(page.getByText('Snap the bag first.')).toBeVisible();
  const add = await page.locator('.kx-photo-add').boundingBox();
  const roaster = await page.getByLabel('Roaster', { exact: true }).boundingBox();
  expect(add?.y ?? 0).toBeLessThan(roaster?.y ?? 0);

  const uploaded = page.waitForResponse(
    (r) => r.url().endsWith('/photos') && r.request().method() === 'POST',
  );
  await page.locator('input[type="file"][data-photo-upload]').setInputFiles({
    name: 'bag.jpg',
    mimeType: 'image/jpeg',
    buffer: await sharp({ create: { width: 1200, height: 900, channels: 3, background: '#7a4a2a' } })
      .jpeg()
      .toBuffer(),
  });
  expect((await uploaded).status()).toBe(200);
  await expect(page.locator('.kx-photos .kx-photo').first()).not.toHaveAttribute('aria-busy', 'true');
  await checkPage(page);

  await page.getByLabel('Roaster', { exact: true }).fill('Lantern Works');
  await page.getByLabel('Coffee', { exact: true }).fill(coffee());
  await page.getByRole('button', { name: 'Save coffee' }).click();
  await expect(page.getByText('Coffee added.')).toBeVisible();
  await expect(page.locator('.kx-thumbs .kx-thumb')).toHaveCount(1);
  // A page you browse has the Back arrow.
  await expect(page.locator('.kx-header .kx-icon--back')).toHaveCount(1);
});

test('a coffee you have had before becomes a new bag', async ({ page }) => {
  await signIn(page, '/coffees/new');
  await page.getByLabel('Roaster', { exact: true }).fill('lantern works');
  await page.getByLabel('Coffee', { exact: true }).fill(coffee().toLowerCase());
  await page.getByLabel('Roasted').fill('2026-12-03');
  await page.getByRole('button', { name: 'Save coffee' }).click();
  await expect(page.getByText("You've had this one before. New bag added.")).toBeVisible();
  // One coffee, under the name it already had, with two bags; the new one is lit.
  await expect(page.getByRole('heading', { level: 1, name: coffee() })).toBeVisible();
  await expect(page.locator('a.kx-row[href^="/bags/"]')).toHaveCount(2);
  const lit = page.locator('a[data-lit]');
  await expect(lit).toHaveCount(1);
  await expect(lit).toContainText('Roasted Dec 3');
  await checkPage(page);
});

test('the header stays, and fills in once the page scrolls under it', async ({ page }) => {
  await shortScreen(page);
  await openCoffee(page);
  const header = page.locator('.kx-header');
  const late = page.locator('.kx-header__title--late');
  await expect(late).toHaveText(coffee());
  // At the top the header is clear and the coffee's name is on its label, not in the header.
  expect(await veil(page)).toBe('0');
  await expect(late).toHaveCSS('opacity', '0');

  await page.evaluate('window.scrollTo(0, 400)');
  await expect.poll(() => veil(page)).toBe('1');
  await expect(late).toHaveCSS('opacity', '1');
  expect(Math.round((await header.boundingBox())?.y ?? -1)).toBe(0);
  await checkPage(page);

  // Scrolling back undoes it: the veil follows the scroll, it is not a switch.
  await page.evaluate('window.scrollTo(0, 0)');
  await expect.poll(() => veil(page)).toBe('0');

  // Things you press are not text to select, and a double tap does not zoom.
  await expect(page.locator('a.kx-row').first()).toHaveCSS('user-select', 'none');
  await expect(page.locator('html')).toHaveCSS('touch-action', 'manipulation');
});

test('Back steps back through the history instead of adding to it', async ({ page }) => {
  await signIn(page, '/');
  const nav = page.getByRole('navigation', { name: 'Main' });
  await nav.getByRole('link', { name: 'Coffees' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Coffees' })).toBeVisible();
  await page
    .getByRole('link', { name: new RegExp(coffee()) })
    .first()
    .click();
  await expect(page.getByRole('heading', { level: 1, name: coffee() })).toBeVisible();

  await page.getByRole('link', { name: 'Back to Coffees' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Coffees' })).toBeVisible();
  // Had Back added a page, the phone's own back would return to the coffee. It goes Home.
  await page.goBack();
  await expect.poll(() => path(page)).toBe('/');
  await expect(nav.getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page');
});

test('a saved form leaves no trace behind it', async ({ page }) => {
  await openCoffee(page);
  const coffeePath = path(page);
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Log' }).click();
  await expect(page.getByRole('heading', { name: 'Log a cup' })).toBeVisible();
  await page.getByRole('button', { name: /^Brewer/ }).click();
  await page.getByRole('dialog', { name: 'Brewer' }).getByRole('radio', { name: brewer() }).click();
  await expect(page.getByRole('button', { name: new RegExp(`Brewer.*${brewer()}`) })).toBeVisible();
  await page.getByRole('radio', { name: '8', exact: true }).check();

  // The bag's verdict rides along: empty on a new bag, it starts from 7.0 and steps by halves.
  const verdict = page.getByRole('textbox', { name: /^The bag/ });
  await expect(verdict).toHaveValue('');
  await page.getByRole('button', { name: 'Higher verdict' }).click();
  await expect(verdict).toHaveValue('7.0');
  await page.getByRole('button', { name: 'Higher verdict' }).click();
  await page.getByRole('button', { name: 'Higher verdict' }).click();
  await page.getByRole('button', { name: 'Higher verdict' }).click();
  await expect(verdict).toHaveValue('8.5');
  await checkPage(page);

  await page.getByRole('button', { name: 'Save cup' }).click();
  await expect(page.getByText('Saved. Enjoy the cup!')).toBeVisible();
  expect(path(page)).toBe(coffeePath);
  // The coffee shows its newest bag's verdict, and that bag's row ends in it.
  await expect(page.locator('.kx-label__verdict dd')).toHaveText('8.5');
  await expect(page.locator('a.kx-row[href^="/bags/"] .kx-figure').filter({ hasText: '8.5' })).toHaveCount(1);

  // Going back never reopens the form that was just saved.
  await page.goBack();
  await expect.poll(() => path(page)).not.toContain('/cups/new');
  await expect(page.getByRole('heading', { name: 'Log a cup' })).toHaveCount(0);
});

test('a sheet opens without a ring, follows a drag down, and slides away', async ({ page }) => {
  await signIn(page, '/');
  const log = page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Log' });
  const sheet = page.getByRole('dialog', { name: 'What are you drinking?' });

  await log.click();
  await expect(sheet).toBeVisible();
  // Opened by a press: focus rests on the sheet, so no row is ringed.
  expect(await page.evaluate<string>('document.activeElement?.id')).toBe('log-sheet');
  await checkPage(page);

  // Cancel slides it away before it closes: the sheet is marked as leaving on its way out.
  await page.evaluate(`
    window.kxLeft = false;
    new MutationObserver(() => {
      if (document.getElementById('log-sheet').hasAttribute('data-leaving')) window.kxLeft = true;
    }).observe(document.getElementById('log-sheet'), { attributes: true });`);
  await sheet.getByRole('button', { name: 'Cancel' }).click();
  await expect(sheet).toBeHidden();
  expect(await page.evaluate<boolean>('window.kxLeft')).toBe(true);

  // Dragging, on a sheet that is always short enough not to scroll: a bag's menu. (A sheet
  // taller than the screen scrolls under a finger instead, and closes the other ways.)
  await page.goto('/coffees');
  await page
    .getByRole('link', { name: new RegExp(coffee()) })
    .first()
    .click();
  await page.locator('a.kx-row[href^="/bags/"]').first().click();
  const bagPath = path(page);
  const more = page.getByRole('button', { name: 'More' });
  const menu = page.getByRole('dialog', { name: 'This bag' });
  const dragged = () => page.evaluate<string>("document.getElementById('bag-menu').style.transform");
  /** A point on the menu's first row: a drag may start on anything, a link included. */
  const grab = async () => {
    const box = await menu.boundingBox();
    return { x: (box?.x ?? 0) + (box?.width ?? 0) / 2, y: (box?.y ?? 0) + 40 };
  };

  // A short drag follows the finger, then settles back where it was.
  await more.click();
  await expect(menu).toBeVisible();
  await page.waitForTimeout(400); // let it finish arriving
  const rest = await grab();
  await page.mouse.move(rest.x, rest.y);
  await page.mouse.down();
  await page.mouse.move(rest.x, rest.y + 30, { steps: 4 });
  await expect(page.locator('#bag-menu[data-dragging]')).toHaveCount(1);
  expect(await dragged()).toBe('translateY(30px)');
  await page.waitForTimeout(250); // a slow drag, not a flick
  await page.mouse.up();
  await expect(page.locator('#bag-menu[data-settling]')).toHaveCount(0);
  await expect(menu).toBeVisible();
  // It is back where it was (its arrival does not play again), and the row under the
  // finger was not pressed.
  await expect.poll(async () => Math.round((await grab()).y)).toBe(Math.round(rest.y));
  expect(path(page)).toBe(bagPath);

  // A long drag takes it away, again without pressing anything.
  await page.mouse.move(rest.x, rest.y);
  await page.mouse.down();
  await page.mouse.move(rest.x, rest.y + 200, { steps: 8 });
  await page.mouse.up();
  await expect(menu).toBeHidden();
  expect(path(page)).toBe(bagPath);
});

test('the current tab scrolls back to the top without loading the page again', async ({ page }) => {
  // Short enough that Home scrolls however little is on it.
  await shortScreen(page, 320);
  await signIn(page, '/');
  await page.evaluate('window.kxKept = true; window.scrollTo(0, document.documentElement.scrollHeight)');
  await expect.poll(() => scrollY(page)).toBeGreaterThan(50);
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Home' }).click();
  await expect.poll(() => scrollY(page)).toBe(0);
  expect(await page.evaluate<boolean>('window.kxKept === true')).toBe(true);
});
