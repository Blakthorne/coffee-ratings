import { describe, expect, it, vi } from 'vitest';
import { movableClock, ORIGIN, OWNER, SITE, testApp, testSignIn, words } from '../support/app.ts';
import { softPasskey } from '../support/authenticator.ts';

type Challenge = { challenge: string };

/** The sign-in pages, with a passkey already added for the owner. */
async function withPasskey(clock = movableClock()) {
  const t = await testSignIn({ clock });
  const key = softPasskey(ORIGIN);
  const added = await t.accounts.addPasskey(
    1,
    SITE,
    key.register(await t.accounts.passkeyToAdd(1, SITE)),
    'iPhone',
  );
  expect(added).toBe(true);
  const ask = async () => (await (await t.postJson('/sign-in/passkey/options', {})).json()) as Challenge;
  return { ...t, clock, key, ask };
}

describe('passkeys', () => {
  it('are added from Settings, and listed there', async () => {
    const t = await testApp();
    const key = softPasskey(ORIGIN);
    const options = (await (await t.postJson('/passkeys/options', {})).json()) as Challenge;
    expect(options).toMatchObject({
      rp: { id: 'localhost', name: 'Dialed' },
      user: { name: OWNER },
      authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
    });
    const res = await t.request('/passkeys', {
      method: 'POST',
      body: JSON.stringify({ response: key.register(options) }),
      headers: { 'Content-Type': 'application/json', 'User-Agent': 'iPhone Safari/605' },
    });
    expect(await res.json()).toEqual({ ok: true });
    const page = await words(await t.request('/settings/passkeys'));
    expect(page).toContain('Safari on iPhone');
    expect(page).toContain('Added today at 3:15 PM');
    await t.post('/settings/passkeys/remove', { passkey: key.id });
    expect(await t.accounts.passkeysOf(1)).toEqual([]);
  });

  it('sign their person in with no email and no code', async () => {
    const t = await withPasskey();
    const res = await t.postJson('/sign-in/passkey', {
      response: t.key.signIn(await t.ask()),
      next: '/coffees',
    });
    expect(await res.json()).toEqual({ ok: true, to: '/coffees' });
    const session = await t.accounts.checkSession(t.jar.get('dialed_session') ?? '');
    expect(session?.who.email).toBe(OWNER);
    expect(t.sent).toEqual([]);
  });

  it('are refused when anything about the answer is off', async () => {
    const t = await withPasskey();
    const tries: [string, () => Promise<unknown>][] = [
      ['made on another site', async () => t.key.signIn(await t.ask(), { origin: 'https://evil.example' })],
      ['for another site', async () => t.key.signIn(await t.ask(), { hostname: 'evil.example' })],
      ['without checking who holds the phone', async () => t.key.signIn(await t.ask(), { verified: false })],
      ['to a question never asked', async () => t.key.signIn({ challenge: 'bm90LWEtcmVhbC1jaGFsbGVuZ2U' })],
      ['from a key nobody added', async () => softPasskey(ORIGIN).signIn(await t.ask())],
      [
        'signed by a different key',
        async () => ({ ...softPasskey(ORIGIN).signIn(await t.ask()), id: t.key.id }),
      ],
      ['that is empty', async () => ({})],
    ];
    for (const [what, answer] of tries) {
      const res = await t.postJson('/sign-in/passkey', { response: await answer() });
      expect(res.status, `an answer ${what}`).toBe(422);
    }
    expect((await t.request('/sign-in/passkey', { method: 'POST', body: 'not json' })).status).toBe(422);
    expect(t.jar.has('dialed_session')).toBe(false);
  });

  it('answer each question once, and within five minutes', async () => {
    const t = await withPasskey();
    const answer = t.key.signIn(await t.ask());
    expect((await t.postJson('/sign-in/passkey', { response: answer })).status).toBe(200);
    expect((await t.newBrowser().postJson('/sign-in/passkey', { response: answer })).status).toBe(422);
    const late = await t.ask();
    t.clock.set('2026-12-06T20:21:00.000Z');
    expect((await t.postJson('/sign-in/passkey', { response: t.key.signIn(late) })).status).toBe(422);
  });

  it('cannot be added to someone else, or with a question meant for signing in', async () => {
    const t = await withPasskey();
    await t.accounts.invite(1, 'friend@example.com', SITE);
    const theirs = await t.accounts.passkeyToAdd(2, SITE);
    expect(await t.accounts.addPasskey(1, SITE, softPasskey(ORIGIN).register(theirs), 'x')).toBe(false);
    expect(await t.accounts.addPasskey(1, SITE, softPasskey(ORIGIN).register(await t.ask()), 'x')).toBe(
      false,
    );
    const again = await t.accounts.passkeyToAdd(2, SITE);
    expect(await t.accounts.addPasskey(2, SITE, t.key.register(again), 'a copy')).toBe(false);
  });
});

describe('who can sign in', () => {
  it('is the owner’s list: invite someone, see them, let them go, have them back', async () => {
    const t = await testApp();
    const added = await t.post('/settings/people/new', { email: ' Friend@Example.com ' });
    expect(added.headers.get('Location')).toBe('/settings/people?done=invitation-sent');
    expect(t.invitations).toMatchObject([{ to: 'friend@example.com', from: OWNER }]);
    const list = await words(await t.request('/settings/people'));
    expect(list).toContain('friend@example.com');
    expect(list).toContain('Invited today at 3:15 PM');
    const again = await t.post('/settings/people/new', { email: 'friend@example.com' });
    expect(await words(again)).toContain('They are already on the list.');
    expect((await t.post('/settings/people/new', { email: 'friend' })).status).toBe(422);
    expect(t.invitations).toHaveLength(1);

    const token = await t.accounts.startSession(2, 'Chrome on Android');
    expect(await words(await t.request('/settings/people/2'))).toContain('Last here today at 3:15 PM');
    await t.post('/settings/people/2/remove', {});
    expect(await t.accounts.checkSession(token)).toBeNull();
    expect(await t.accounts.askForCode('friend@example.com', 'flow')).toBeNull();
    expect((await t.request('/settings/people/2')).status).toBe(404);

    // Back again as the same person, so with the coffees they had.
    await t.post('/settings/people/new', { email: 'friend@example.com' });
    expect(t.invitations).toHaveLength(2);
    expect((await t.accounts.people(1)).map((p) => p.id)).toEqual([1, 2]);
  });

  it('says so when an invitation did not go out, and can send another', async () => {
    const t = await testApp();
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    t.mail.down = true;
    const added = await t.post('/settings/people/new', { email: 'friend@example.com' });
    expect(added.headers.get('Location')).toBe('/settings/people/2?unsent=1');
    const page = await words(await t.request('/settings/people/2?unsent=1'));
    expect(page).toContain("the invitation didn't go out");
    expect(page).toContain('Send a new invitation');
    t.mail.down = false;
    const sent = await t.post('/settings/people/2/invite', {});
    expect(sent.headers.get('Location')).toBe('/settings/people?done=invitation-sent');
    expect(t.invitations).toHaveLength(1);
    expect(logged).toHaveBeenCalledOnce();
    vi.restoreAllMocks();
  });

  it('never lets the owner go', async () => {
    const t = await testApp();
    expect((await t.post('/settings/people/1/remove', {})).status).toBe(404);
    await t.accounts.letGo(1, 1);
    expect(await t.accounts.people(1)).toHaveLength(1);
    expect(await t.accounts.checkSession(await t.accounts.startSession(1, 'x'))).not.toBeNull();
  });

  it('is not there for anyone else, by page or by call', async () => {
    const t = await testApp();
    await t.accounts.invite(1, 'friend@example.com', SITE);
    const friend = t.as({ personId: 2, isOwner: false, email: 'friend@example.com' });
    expect(await words(await friend.request('/settings'))).not.toContain('Who can sign in');
    for (const path of ['/settings/people', '/settings/people/new', '/settings/people/1']) {
      expect((await friend.request(path)).status, path).toBe(404);
    }
    expect((await friend.post('/settings/people/new', { email: 'x@example.com' })).status).toBe(404);
    expect((await friend.post('/settings/people/1/remove', {})).status).toBe(404);
    await expect(t.accounts.people(2)).rejects.toThrow('Only the owner');
    await expect(t.accounts.invite(2, 'x@example.com', SITE)).rejects.toThrow('Only the owner');
    await expect(t.accounts.inviteAgain(2, 2, SITE)).rejects.toThrow('Only the owner');
    await expect(t.accounts.letGo(2, 1)).rejects.toThrow('Only the owner');
  });

  it('follows the address the deployment names for the owner', async () => {
    const { accounts } = await testSignIn();
    await accounts.ensureOwner('New@Example.com');
    expect(await accounts.people(1)).toMatchObject([{ id: 1, email: 'new@example.com', isOwner: true }]);
  });

  it('keeps the owner as they were when that address is already someone else’s', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { accounts } = await testSignIn();
    await accounts.invite(1, 'friend@example.com', SITE);
    await accounts.ensureOwner('friend@example.com');
    expect((await accounts.people(1)).map((p) => [p.email, p.isOwner])).toEqual([
      [OWNER, true],
      ['friend@example.com', false],
    ]);
    expect(logged).toHaveBeenCalledOnce();
  });
});

describe('signed-in devices', () => {
  it('lists your own devices and signs out the others', async () => {
    const t = await testApp();
    await t.accounts.invite(1, 'friend@example.com', SITE);
    const theirs = await t.accounts.startSession(2, 'Firefox on Windows');
    const rows = [
      ['a', 'Safari on iPhone', '2026-12-05T14:00:00.000Z'],
      ['b', 'Chrome on Android', '2026-12-01T14:00:00.000Z'],
    ] as const;
    for (const [c, label, lastSeenAt] of rows) {
      await t.accountsDb
        .insertInto('sessions')
        .values({
          tokenHash: c.repeat(64),
          personId: 1,
          label,
          lastSeenAt,
          expiresAt: '2027-12-01T00:00:00.000Z',
        })
        .execute();
    }
    const page = await words(await t.request('/settings/sessions'));
    expect(page).toContain('Safari on iPhone');
    expect(page).toContain('Last used yesterday at 9:00 AM');
    expect(page).toContain('This device');
    expect(page).not.toContain('Firefox on Windows');
    await t.post('/settings/sessions/sign-out', { session: 'a'.repeat(64) });
    expect(await t.accounts.sessionsOf(1)).toHaveLength(2);
    const res = await t.post('/settings/sessions/sign-out', { session: 'others' });
    expect(res.headers.get('Location')).toBe('/settings/sessions?done=signed-out-others');
    expect(await t.accounts.sessionsOf(1)).toHaveLength(1);
    // Nobody can sign out a device that is not theirs.
    const [hash] = (await t.accounts.sessionsOf(2)).map((s) => s.tokenHash);
    await t.post('/settings/sessions/sign-out', { session: hash ?? '' });
    expect(await t.accounts.checkSession(theirs)).not.toBeNull();
  });
});
