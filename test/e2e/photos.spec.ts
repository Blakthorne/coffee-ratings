import { expect, test } from '@playwright/test';
import sharp from 'sharp';
import { checkPage, signIn } from './support.ts';

// The milestone's "done when": take a photo from the form, see its thumbnail before
// saving; the upload is under about 1 MB.
test.describe.configure({ mode: 'serial', timeout: 60_000 });

const tag = () => test.info().project.name;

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
  await page.locator('input[type="file"][data-photo-upload]').setInputFiles({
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
