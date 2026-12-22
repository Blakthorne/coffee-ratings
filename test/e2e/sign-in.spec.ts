import { expect, type Page, test } from '@playwright/test';
import { checkPage, codeFor, enterCode, signIn, signInWithCode, tag } from './support.ts';

test.describe.configure({ timeout: 90_000 });

const FRIEND = 'friend@example.com';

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
  // An iPhone is offered the home screen before anything else, and Android at the end.
  const iPhone = test.info().project.name === 'iphone';
  if (iPhone) {
    await expect(phone.getByText('Before you sign in')).toBeVisible();
    await checkPage(phone);
    await phone.getByRole('link', { name: 'Sign in here instead' }).click();
  }
  await expect(phone.getByText('A coffee log of your own')).toBeVisible();
  await checkPage(phone);
  await phone.getByRole('button', { name: 'Come in' }).click();
  await expect(phone.getByText('Skip the code next time')).toBeVisible();
  await checkPage(phone);
  await phone.getByRole('link', { name: 'Not now' }).click();
  if (!iPhone) {
    // Chrome made for tests never offers to install, so the steps stand in for the button.
    await expect(phone.getByText("Open Chrome's menu")).toBeVisible();
    await expect(phone.getByRole('button', { name: 'Install Dialed' })).toBeHidden();
    await checkPage(phone);
    await phone.getByRole('link', { name: 'Not now' }).click();
  }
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
    await expect(page.getByRole('button', { name: 'Email a code' })).toBeVisible();
    await page.goto('/sign-in');
    await expect(page).toHaveURL('/sign-in');
    await expect(page.getByRole('button', { name: 'Email a code' })).toBeVisible();
  } else {
    await signIn(page);
    await page.goto('/home-screen?next=/places');
    await expect(page).toHaveURL('/places');
  }
});
