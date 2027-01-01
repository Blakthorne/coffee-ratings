import { expect, test } from '@playwright/test';
import sharp from 'sharp';
import { checkPage, signIn, tag } from './support.ts';

// The milestone's "done when": take a photo from the form, see its thumbnail before
// saving; the upload is under about 1 MB.
test.describe.configure({ mode: 'serial', timeout: 60_000 });

async function photo() {
  // A 4032 x 3024 "phone photo": soft gradients, like a real picture of a bag.
  const w = 4032;
  const h = 3024;
  const raw = Buffer.alloc(w * h * 3);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const i = (y * w + x) * 3;
      raw[i] = (x / w) * 200 + 30;
      raw[i + 1] = (y / h) * 150 + 40;
      raw[i + 2] = ((x + y) % 97) + 60;
    }
  }
  return sharp(raw, { raw: { width: w, height: h, channels: 3 } })
    .jpeg({ quality: 92 })
    .toBuffer();
}

test('a photo on a place, seen before saving', async ({ page }) => {
  await signIn(page, '/places/new');
  await page.getByLabel('Name').fill(`Photo Café ${tag()}`);
  const uploaded = page.waitForResponse(
    (r) => r.url().endsWith('/photos') && r.request().method() === 'POST',
  );
  await page.locator('input[type="file"][multiple][data-photo-upload]').setInputFiles({
    name: 'bag.jpg',
    mimeType: 'image/jpeg',
    buffer: await photo(),
  });
  const res = await uploaded;
  expect(res.status()).toBe(200);
  const json = (await res.json()) as { bytes: number };
  expect(json.bytes).toBeLessThan(1024 * 1024);
  const item = page.locator('.kx-photos .kx-photo').first();
  await expect(item).not.toHaveAttribute('aria-busy', 'true');
  await expect(item.locator('input[type="hidden"][name="photo"]')).toHaveCount(1);
  await expect(item.locator('img')).toHaveAttribute('src', /-thumb\.jpg$/);
  await checkPage(page);
  await page.getByRole('button', { name: 'Save place' }).click();
  await expect(page.getByText('Place saved.')).toBeVisible();
  await expect(page.locator('.kx-thumbs .kx-thumb')).toHaveCount(1);
  await checkPage(page);
});

test('a photo taken off before saving is not kept', async ({ page }) => {
  await signIn(page, '/places');
  await page
    .getByRole('link', { name: new RegExp(`Photo Café ${tag()}`) })
    .first()
    .click();
  await page.getByRole('link', { name: 'Edit this place' }).click();
  await page.getByRole('button', { name: 'Remove photo 1' }).click();
  await page.getByRole('button', { name: 'Save place' }).click();
  await expect(page.getByText('Place saved.')).toBeVisible();
  await expect(page.locator('.kx-thumbs')).toHaveCount(0);
});

test('a photo taken on the spot', async ({ page }) => {
  await signIn(page, '/places/new');
  const take = page.getByLabel('Take photo');
  // What makes a phone open its camera: `capture`, and nothing but pictures asked for.
  await expect(take).toHaveAttribute('capture', 'environment');
  await expect(page.locator('.kx-photo-add:visible > input[multiple]')).toHaveAccessibleName('Choose');
  await expect(take).toHaveAttribute('accept', /^image\/[a-z]+(,image\/[a-z]+)*$/);
  const choosing = page.waitForEvent('filechooser');
  await take.click();
  const chooser = await choosing;
  expect(chooser.isMultiple()).toBe(false);
  await chooser.setFiles({ name: 'bag.jpg', mimeType: 'image/jpeg', buffer: await photo() });
  const item = page.locator('.kx-photos .kx-photo');
  await expect(item.locator('input[type="hidden"][name="photo"]')).toHaveCount(1);
  // It joins the row ahead of the two tiles, and taking it off lands back on the first.
  await expect(page.locator('.kx-photos > li').first()).toHaveClass('kx-photo');
  await checkPage(page);
  await page.getByRole('button', { name: 'Remove photo 1' }).click();
  await expect(item).toHaveCount(0);
  await expect(take).toBeFocused();
});

test('a computer has one tile, named Add', async ({ browser, baseURL }) => {
  const context = await browser.newContext({
    ...(baseURL ? { baseURL } : {}),
    isMobile: false,
    hasTouch: false,
  });
  const page = await context.newPage();
  await signIn(page, '/places/new');
  const add = page.locator('.kx-photo-add:visible > input');
  await expect(add).toHaveCount(1);
  await expect(add).toHaveAccessibleName('Add');
  await context.close();
});
