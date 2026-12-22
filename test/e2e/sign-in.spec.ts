import { expect, test } from '@playwright/test';
import { checkPage, codeFor, enterCode, signIn, signInWithCode } from './support.ts';

test.describe.configure({ timeout: 90_000 });

const FRIEND = 'friend@example.com';

test('a friend is invited, comes in by the link, and finds a diary of their own', async ({
  page,
  browser,
}, info) => {
  const email = `${info.project.name}-${FRIEND}`;
  await signIn(page, '/settings');
  await page.getByRole('link', { name: 'Who can sign in' }).click();
  await page.getByRole('link', { name: 'Invite someone' }).click();
  await checkPage(page);
  await page.getByLabel('Email').fill(email);
  await page.getByRole('button', { name: 'Send invitation' }).click();
  await expect(page.getByText('Invitation sent.')).toBeVisible();
  await checkPage(page);

  const theirs = await browser.newContext();
  const phone = await theirs.newPage();
  await phone.goto(await codeFor(phone, `invitation:${email}`));
  await expect(phone.getByText('A coffee log of your own')).toBeVisible();
  await checkPage(phone);
  await phone.getByRole('button', { name: 'Come in' }).click();
  await expect(phone.getByText('Skip the code next time')).toBeVisible();
  await checkPage(phone);
  await phone.getByRole('link', { name: 'Not now' }).click();
  await expect(phone.getByText('Welcome in. Three small steps')).toBeVisible();
  await phone.goto('/settings');
  await expect(phone.getByText('Who can sign in')).toBeHidden();
  await phone.getByRole('button', { name: 'Sign out' }).click();

  // The link is spent, and says where to go instead.
  await phone.goto(await codeFor(phone, `invitation:${email}`));
  await expect(phone.getByText('This invitation has run out')).toBeVisible();
  await checkPage(phone);

  // From here on they sign in with a code.
  await phone.goto('/coffees');
  await expect(phone).toHaveURL('/sign-in?next=%2Fcoffees');
  await checkPage(phone);
  await phone.getByLabel('Email').fill(email);
  await phone.getByRole('button', { name: 'Email a code' }).click();
  await expect(phone.getByRole('heading', { name: 'Check your email' })).toBeVisible();
  await checkPage(phone);
  const code = await codeFor(phone, email);
  await phone.getByLabel('Code').fill(code === '123456' ? '654321' : '123456');
  await phone.getByRole('button', { name: 'Sign in' }).click();
  await expect(phone.getByText("That code didn't match, or it has run out.")).toBeVisible();
  await expect(phone.getByLabel('Code')).toBeFocused();
  await phone.getByLabel('Code').fill(code);
  await phone.getByRole('button', { name: 'Sign in' }).click();
  await phone.getByRole('link', { name: 'Not now' }).click();
  await expect(phone).toHaveURL('/coffees');

  // Taken off the list, they are out at once.
  await page.getByRole('link', { name: new RegExp(email) }).click();
  await expect(page.getByText(/^Last here today/)).toBeVisible();
  await checkPage(page);
  await page.getByRole('button', { name: 'Remove from the list' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Remove', exact: true }).click();
  await expect(page.getByText('Signed out and off the list.')).toBeVisible();
  await phone.goto('/coffees');
  await expect(phone).toHaveURL(/\/sign-in/);
  await theirs.close();
});

test('a passkey is added after a code, then signs in by itself', async ({ page }, info) => {
  test.skip(info.project.name !== 'pixel', 'only Chromium can pretend to be a phone with passkeys');
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('WebAuthn.enable');
  const { authenticatorId } = await cdp.send('WebAuthn.addVirtualAuthenticator', {
    options: {
      protocol: 'ctap2',
      transport: 'internal',
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
    },
  });
  await page.goto('/sign-in?next=/places');
  await enterCode(page);
  await page.getByRole('button', { name: 'Add a passkey' }).click();
  await expect(page).toHaveURL('/places');

  await page.goto('/settings/passkeys');
  await expect(page.getByText('Chrome on Android')).toBeVisible();
  await checkPage(page);
  await page.goto('/settings');
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL('/sign-in');
  await page.goto('/sign-in?next=/insights');
  await page.getByRole('button', { name: 'Use a passkey' }).click();
  await expect(page).toHaveURL('/insights');

  // Removed in Settings, it no longer opens anything, and the page says so.
  await page.goto('/settings/passkeys');
  await page.getByRole('button', { name: /^Remove the passkey/ }).click();
  await expect(page.getByText('No passkeys yet.')).toBeVisible();
  await page.goto('/settings');
  await page.getByRole('button', { name: 'Sign out' }).click();
  await page.goto('/sign-in');
  await page.getByRole('button', { name: 'Use a passkey' }).click();
  await expect(page.getByText("That passkey didn't work here.")).toBeVisible();
  await cdp.send('WebAuthn.removeVirtualAuthenticator', { authenticatorId });
  await signInWithCode(page);
});
