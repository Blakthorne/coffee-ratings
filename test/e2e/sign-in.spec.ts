import { expect, type Page, test } from '@playwright/test';
import { checkPage, codeFor, enterCode, notNow, signIn, signInWithCode, tag } from './support.ts';

test.describe.configure({ timeout: 90_000 });

const FRIEND = 'friend@example.com';
const PASSWORD = 'two sugars, no regrets';

test('a friend is invited, comes in by the link, and finds a diary of their own', async ({
  page,
  browser,
}) => {
  const email = `${tag()}-${FRIEND}`;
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
  // A password is offered, and this friend never wants one.
  await expect(phone.getByText('Or skip this')).toBeVisible();
  await checkPage(phone);
  await phone.getByRole('link', { name: 'Not now' }).click();
  // Then the home screen, in each phone's own way.
  if (test.info().project.name === 'iphone') {
    await expect(phone.getByText('with a code sent to your email')).toBeVisible();
  } else {
    // Chrome made for tests never offers to install, so the steps stand in for the button.
    await expect(phone.getByText("Open Chrome's menu")).toBeVisible();
    await expect(phone.getByRole('button', { name: 'Install Dialed' })).toBeHidden();
  }
  await checkPage(phone);
  await phone.getByRole('link', { name: 'Not now' }).click();
  await expect(phone.getByText('Your first cup goes here')).toBeVisible();
  await phone.goto('/settings');
  await expect(phone.getByText('Who can sign in')).toBeHidden();
  await phone.getByRole('button', { name: 'Sign out' }).click();
  await expect(phone).toHaveURL('/sign-in');

  // The link is spent, and says where to go instead.
  await phone.goto(await codeFor(phone, `invitation:${email}`));
  await expect(phone.getByText('This invitation has run out')).toBeVisible();
  await checkPage(phone);

  // From here on they sign in with a code, and are not asked about a password again.
  await phone.goto('/coffees');
  await expect(phone).toHaveURL('/sign-in?next=%2Fcoffees');
  await checkPage(phone);
  await phone.getByLabel('Email').fill(email);
  await phone.getByRole('button', { name: 'Email a code instead' }).click();
  await expect(phone.getByRole('heading', { name: 'Check your email' })).toBeVisible();
  await checkPage(phone);
  const code = await codeFor(phone, email);
  await phone.getByLabel('Code').fill(code === '123456' ? '654321' : '123456');
  await phone.getByRole('button', { name: 'Sign in' }).click();
  await expect(phone.getByText("That code didn't match, or it has run out.")).toBeVisible();
  await expect(phone.getByLabel('Code')).toBeFocused();
  await phone.getByLabel('Code').fill(code);
  await phone.getByRole('button', { name: 'Sign in' }).click();
  expect(await notNow(phone)).toBe(false);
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

test('a password is chosen after a code, and changed in Settings', async ({ page, browser }) => {
  // Someone of their own, since a new password signs out every other device.
  const email = `${tag()}-password@example.com`;
  await signIn(page, '/settings/people/new');
  await page.getByLabel('Email').fill(email);
  await page.getByRole('button', { name: 'Send invitation' }).click();
  await expect(page.getByText('Invitation sent.')).toBeVisible();

  const theirs = await browser.newContext();
  const phone = await theirs.newPage();
  await phone.goto('/sign-in?next=/places&here');
  await enterCode(phone, email);
  // It can be looked at while it is typed, and one known from a leak is refused.
  const chosen = phone.getByLabel('New password');
  await chosen.fill('correcthorsebatterystaple');
  await expect(chosen).toHaveAttribute('type', 'password');
  await phone.getByText('Show password').click();
  await expect(chosen).toHaveAttribute('type', 'text');
  await checkPage(phone);
  await phone.getByRole('button', { name: 'Save password' }).click();
  await expect(phone.getByText('That one has turned up in a leak')).toBeVisible();
  await expect(chosen).toBeFocused();
  await expect(chosen).toHaveValue('');
  await expect(chosen).toHaveAttribute('type', 'password');
  await checkPage(phone);
  await chosen.fill(PASSWORD);
  await phone.getByRole('button', { name: 'Save password' }).click();
  await expect(phone.getByText('Skip the code next time')).toBeVisible();
  await phone.getByRole('link', { name: 'Not now' }).click();
  expect(await codeFor(phone, `password:${email}`)).toMatch(/ at \d+:\d\d [AP]M/);

  // Signed in again with it, changing it takes the old one.
  await phone.goto('/settings');
  await phone.getByRole('button', { name: 'Sign out' }).click();
  await expect(phone).toHaveURL('/sign-in');
  await phone.goto('/sign-in?here');
  await phone.getByLabel('Email').fill(email);
  await phone.getByLabel('Password').fill('not this one');
  await phone.getByRole('button', { name: 'Sign in' }).click();
  await expect(phone.getByText("That email and password don't go together.")).toBeVisible();
  await expect(phone.getByLabel('Password')).toBeFocused();
  await expect(phone.getByLabel('Email')).toHaveValue(email);
  await checkPage(phone);
  await phone.getByLabel('Password').fill(PASSWORD);
  await phone.getByLabel('Password').press('Enter');
  await expect(phone.getByText('Your first cup goes here')).toBeVisible();
  await phone.goto('/settings');
  await phone.getByRole('link', { name: 'Password' }).click();
  await checkPage(phone);
  await phone.getByLabel('New password').fill('one more for the road');
  await phone.getByRole('button', { name: 'Change password' }).click();
  await expect(phone.getByText('Type your current password first.')).toBeVisible();
  await expect(phone.getByLabel('Current password')).toBeFocused();
  await checkPage(phone);
  await phone.getByLabel('Current password').fill(PASSWORD);
  await phone.getByLabel('New password').fill('one more for the road');
  await phone.getByRole('button', { name: 'Change password' }).click();
  await expect(phone.getByText('Password saved.')).toBeVisible();

  // Forgotten, a code leads to a new one.
  await phone.getByRole('button', { name: 'Sign out' }).click();
  await expect(phone).toHaveURL('/sign-in');
  await phone.goto('/sign-in?here');
  await enterCode(phone, email);
  await expect(phone.getByText('Choose a new password')).toBeVisible();
  await checkPage(phone);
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
  await signIn(page); // which passes on a password, so a code leads straight to the passkey
  await page.context().clearCookies();
  await page.goto('/sign-in?next=/places&here');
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

/** Chrome saying it is ready to ask, and what the person then answers. */
const chromeAsks = (page: Page, outcome: 'accepted' | 'dismissed') =>
  page.evaluate(`window.dispatchEvent(Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
    prompt: async () => {},
    userChoice: Promise.resolve({ outcome: '${outcome}' }),
  }))`);

test('Install Dialed asks through Chrome, and the steps stand in after a no', async ({ page }, info) => {
  test.skip(info.project.name !== 'pixel', 'no page can ask an iPhone to install anything');
  await signIn(page);
  await page.goto('/home-screen?next=/places');
  const install = page.getByRole('button', { name: 'Install Dialed' });
  await chromeAsks(page, 'dismissed');
  await expect(install).toBeVisible();
  await expect(page.getByText("Open Chrome's menu")).toBeHidden();
  await checkPage(page);
  await install.click();
  await expect(page.getByText("Open Chrome's menu")).toBeVisible();
  await expect(install).toBeHidden();

  await chromeAsks(page, 'accepted');
  await install.click();
  await expect(page).toHaveURL('/places');
});

test('opened from the home screen, Dialed goes straight past the step', async ({ page }, info) => {
  await page.addInitScript({ content: "Object.defineProperty(navigator, 'standalone', { value: true })" });
  if (info.project.name === 'iphone') {
    await page.goto('/sign-in?next=/places');
    await expect(page.getByRole('button', { name: 'Email a code instead' })).toBeVisible();
    await page.goto('/sign-in');
    await expect(page).toHaveURL('/sign-in');
    await expect(page.getByRole('button', { name: 'Email a code instead' })).toBeVisible();
  } else {
    await signIn(page);
    await page.goto('/home-screen?next=/places');
    await expect(page).toHaveURL('/places');
  }
});
