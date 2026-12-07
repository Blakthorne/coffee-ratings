import { expect, test } from '@playwright/test';
import { checkPage, PASSWORD, signIn } from './support.ts';

test('sign-in page is clean and says so kindly when the password is wrong', async ({ page }) => {
  await page.goto('/sign-in');
  await checkPage(page);
  await page.getByLabel('Password').fill('not it');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByText("That password didn't match. Give it another try.")).toBeVisible();
  await expect(page.getByLabel('Password')).toBeFocused();
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL('/');
});

// The browser tests share one database, so Home may or may not be empty here; the
// first-run steps themselves are covered by the handler tests.
test('home has its tab bar, with Home current', async ({ page }) => {
  await signIn(page);
  await expect(page.getByRole('heading', { level: 1, name: 'Dialed' })).toBeVisible();
  const nav = page.getByRole('navigation', { name: 'Main' });
  await expect(nav.getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page');
  await checkPage(page);
});

test('Log asks what you are drinking', async ({ page }) => {
  await signIn(page);
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Log' }).click();
  const sheet = page.getByRole('dialog', { name: 'What are you drinking?' });
  await expect(sheet).toBeVisible();
  await expect(sheet.getByRole('link', { name: 'Something at a café' })).toBeVisible();
  await sheet.getByRole('button', { name: 'Cancel' }).click();
  await expect(sheet).toBeHidden();
});
