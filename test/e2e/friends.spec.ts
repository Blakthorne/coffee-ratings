import { type Browser, expect, type Page, test } from '@playwright/test';
import sharp from 'sharp';
import { checkPage, codeFor, signIn, signInWithCode, tag } from './support.ts';

// Two people on two phones: a coffee goes from one to the other with a photo, is turned
// over, wanted, tried and answered; then a café does the same.
test.describe.configure({ mode: 'serial', timeout: 60_000 });
// A step that cannot be taken says so soon, not when the whole test runs out.
test.use({ actionTimeout: 10_000 });

const email = () => `${tag()}-friend@example.com`;
const coffee = () => `Hambela ${tag()}`;
const cafe = () => `Corner Counter ${tag()}`;
const them = () => `Sam ${tag()}`;
const me = () => `David ${tag()}`;

let phone: Page;

const post = async (page: Page, path: string, form: Record<string, string>) => {
  const headers = { Origin: new URL(page.url()).origin };
  const res = await page.request.post(path, { form, headers, maxRedirects: 0 });
  expect(res.status(), `${path}: ${(await res.text()).slice(0, 300)}`).toBe(303);
};

/** A friend on the list, signed in on a phone of their own, with a name. */
async function friendsPhone(page: Page, browser: Browser) {
  await post(page, '/settings/people/new', { email: email() });
  const theirs = await (await browser.newContext()).newPage();
  await signInWithCode(theirs, email());
  await post(theirs, '/settings/name', { name: them() });
  return theirs;
}

test('a coffee goes to a friend with a note and a photo', async ({ page, browser }) => {
  await signIn(page, '/');
  phone = await friendsPhone(page, browser);
  await post(page, '/coffees', {
    ...{ roaster: 'North Lantern', name: coffee(), country: 'ET', process: 'natural' },
    ...{ notes: 'blueberry, jasmine', opened: '1' },
  });
  await page.goto('/coffees');
  await page.getByRole('link', { name: new RegExp(coffee()) }).click();
  await page.getByRole('link', { name: 'Send to a friend' }).click();
  // The first time, a name comes first, and leads on to the coffee.
  await expect(page.getByRole('heading', { name: 'Your name' })).toBeVisible();
  await checkPage(page);
  await page.getByLabel('What do your friends call you?').fill(me());
  await page.getByRole('button', { name: 'Save name' }).click();
  await expect(page.getByRole('heading', { name: 'Send to a friend' })).toBeVisible();
  const to = page.getByRole('radio', { name: them() });
  if (!(await to.isChecked())) await to.check();
  await page.getByLabel('Why this one?').fill('You never taste the fruit on the bag. Try this.');
  const picture = await sharp({ create: { width: 900, height: 700, channels: 3, background: '#a5622b' } })
    .jpeg()
    .toBuffer();
  await page
    .locator('input[type="file"][multiple][data-photo-upload]')
    .setInputFiles({ name: 'bag.jpg', mimeType: 'image/jpeg', buffer: picture });
  await expect(page.getByRole('button', { name: 'Remove photo 1' })).toBeVisible();
  await checkPage(page);
  await page.getByRole('button', { name: `Send to ${them()}` }).click();
  await expect(page.getByText('On its way. Hope they like it!')).toBeVisible();
  await expect(page.getByText('Sent today')).toBeVisible();
  await checkPage(page);
  expect(await codeFor(page, `coffee:${email()}`)).toBe(me());
});

test('it is turned over, and wanted', async () => {
  await phone.goto('/');
  const [arrived, other] = [phone.locator('.kx-turn__side').first(), phone.locator('.kx-turn__side').last()];
  await expect(arrived).toContainText('You never taste the fruit on the bag.');
  // The coffee faces away: nothing reads it out or can press it.
  await expect(other).toHaveAttribute('inert');
  await expect(other).toBeHidden();
  await expect(phone.getByRole('button', { name: 'Want to try' })).toBeHidden();
  await checkPage(phone);
  const noted = phone.waitForResponse((r) => r.url().endsWith('/open'));
  await phone.getByRole('button', { name: 'See the coffee' }).click();
  await expect(other).toBeFocused();
  await expect(arrived).toHaveAttribute('inert');
  await expect(arrived).toBeHidden();
  await expect(other).toContainText(coffee());
  expect((await noted).status()).toBe(204);
  await expect(phone.getByRole('button', { name: 'See the coffee' })).toBeHidden();
  await expect(phone.locator('.kx-turn .kx-thumb img')).toBeVisible();
  await checkPage(phone);
  // Left and come back to, it is still turned.
  await phone.reload();
  await expect(phone.getByRole('button', { name: 'Want to try' })).toBeVisible();
  await checkPage(phone);
  await phone.getByRole('button', { name: 'Want to try' }).click();
  await expect(phone.getByText("On your list. Hope it's a good one!")).toBeVisible();
  await expect(phone.getByText('A coffee for you')).toBeHidden();
});

test('a verdict offers to tell them, and both figures come back', async ({ page }) => {
  await phone.goto('/coffees');
  await phone.getByRole('link', { name: new RegExp(coffee()) }).click();
  await expect(phone.getByText(`From ${me()}`)).toBeVisible();
  await checkPage(phone);
  await phone.getByRole('link', { name: 'Add a bag' }).click();
  await phone.getByRole('button', { name: /^Save/ }).click();
  await phone.getByRole('link', { name: 'Give this bag a verdict' }).click();
  await phone.getByRole('radio', { name: '8', exact: true }).check();
  await phone.getByRole('checkbox', { name: '+ ½' }).check();
  await phone.getByRole('button', { name: 'Save verdict' }).click();
  const sheet = phone.getByRole('dialog', { name: `Tell ${me()} what you thought?` });
  await expect(sheet).toBeVisible();
  await checkPage(phone);
  await sheet.getByLabel(`A line for ${me()}`).fill('OK, fine. Blueberry.');
  await sheet.getByRole('button', { name: `Tell ${me()}` }).click();
  await expect(phone.getByText("Sent back. They'll be glad to hear it!")).toBeVisible();
  await expect(sheet).toBeHidden();

  await signIn(page, '/');
  await expect(page.getByText(`${them()} tried your coffee`)).toBeVisible();
  await expect(page.getByText('OK, fine. Blueberry.')).toBeVisible();
  await checkPage(page);
  await page.getByRole('button', { name: 'Put it away' }).click();
  await expect(page.getByText('Put away.')).toBeVisible();
  await expect(page.getByText(`${them()} tried your coffee`)).toBeHidden();
});

test('a cup at a café sends the café', async ({ page }) => {
  await signIn(page, '/');
  await post(page, '/cups/cafe', {
    ...{ new_place: cafe(), drink: 'flat_white', drank_on: '2026-12-02', rating: '9' },
  });
  await page.goto('/places');
  await page.getByRole('link', { name: new RegExp(cafe()) }).click();
  await page.getByRole('link', { name: /Flat white/ }).click();
  await page.getByRole('link', { name: 'Send to a friend' }).click();
  await expect(page.getByText('Your rating 9.0')).toBeVisible();
  await checkPage(page);
  const to = page.getByRole('radio', { name: them() });
  if (!(await to.isChecked())) await to.check();
  await page.getByRole('button', { name: `Send to ${them()}` }).click();
  await expect(page.getByText('On its way. Hope they like it!')).toBeVisible();

  await phone.goto('/');
  await expect(phone.getByText('A café for you')).toBeVisible();
  await phone.getByRole('button', { name: 'See the café' }).click();
  await expect(phone.getByRole('group', { name: 'The café' })).toContainText(cafe());
  await checkPage(phone);
  await phone.getByRole('button', { name: 'Want to visit' }).click();
  await expect(phone.getByText("On your list. Hope it's a good one!")).toBeVisible();
  await phone.goto('/places');
  await expect(phone.getByText('Want to visit')).toBeVisible();
  await phone.getByRole('link', { name: new RegExp(cafe()) }).click();
  await expect(phone.getByText(`From ${me()}`)).toBeVisible();
  await checkPage(phone);
});
