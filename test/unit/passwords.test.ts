import { createHash } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { newPasswordEmail } from '../../src/accounts/mail.ts';
import {
  askPwnedPasswords,
  hashPassword,
  missWords,
  verifyPassword,
  whyNotPassword,
} from '../../src/accounts/passwords.ts';

describe('a kept password', () => {
  it('is told from any other, and is never the same twice', async () => {
    const [one, two] = [await hashPassword('two sugars'), await hashPassword('two sugars')];
    expect(one).not.toBe(two);
    expect(one).toMatch(/^\$scrypt\$ln=14,r=8,p=5\$[A-Za-z0-9+/]{22}\$[A-Za-z0-9+/]{43}$/);
    expect(await verifyPassword('two sugars', one)).toBe(true);
    for (const other of ['Two sugars', 'two sugars ', 'two sugar', '']) {
      expect(await verifyPassword(other, one), other).toBe(false);
    }
  });

  it('is checked with the settings it was made with', async () => {
    // From RFC 7914: "pleaseletmein" with N=2^14, r=8, p=1, cut to 32 bytes.
    const key = Buffer.from('7023bdcb3afd7348461c06cd81fd38ebfda8fbba904f8e3ea9b543f6545da1f2', 'hex');
    const b64 = (b: Buffer) => b.toString('base64').replace(/=+$/, '');
    const stored = `$scrypt$ln=14,r=8,p=1$${b64(Buffer.from('SodiumChloride'))}$${b64(key)}`;
    expect(await verifyPassword('pleaseletmein', stored)).toBe(true);
    expect(await verifyPassword('pleaseletmeout', stored)).toBe(false);
  });

  it('is the same however a keyboard spells its accents', async () => {
    expect(await verifyPassword('cafe\u0301 au lait', await hashPassword('caf\u00e9 au lait'))).toBe(true);
  });

  it('matches nothing when there is none, or it cannot be read', async () => {
    for (const stored of [null, '', 'two sugars', '$scrypt$ln=14,r=8,p=5$$']) {
      expect(await verifyPassword('two sugars', stored)).toBe(false);
    }
  });
});

describe('a new password', () => {
  const check = (password: string, leaked = false) =>
    whyNotPassword(password, 'friend@example.com', async () => leaked);

  it('needs eight characters, whatever they are', async () => {
    expect(await check('')).toContain('Choose a password first.');
    expect(await check('7 chars')).toContain('Make it at least 8 characters.');
    for (const fine of ['8 chars!', '☕️☕️☕️☕️☕️☕️☕️☕️', 'correct horse battery staple', 'x'.repeat(128)]) {
      expect(await check(fine), fine).toBeNull();
    }
    expect(await check('x'.repeat(129))).toContain('Keep it under 128 characters.');
  });

  it('is not the email address, or known from a leak', async () => {
    expect(await check('Friend@Example.com')).toContain("That's your email address");
    expect(await whyNotPassword('longfriend', 'longfriend@example.com', async () => false)).toContain(
      "That's your email address",
    );
    expect(await check('password1234', true)).toContain('turned up in a leak');
  });
});

describe('asking about leaks', () => {
  afterEach(() => vi.restoreAllMocks());
  const sha1 = createHash('sha1').update('two sugars').digest('hex').toUpperCase();
  const answer = (body: string, status = 200) =>
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response(body, { status }));

  it('sends five characters of the hash and nothing else', async () => {
    const asked = answer(`${'0'.repeat(35)}:3\r\n${sha1.slice(5)}:12`);
    expect(await askPwnedPasswords('two sugars')).toBe(true);
    const [url, init] = asked.mock.calls[0] ?? [];
    expect(url).toBe(`https://api.pwnedpasswords.com/range/${sha1.slice(0, 5)}`);
    expect(JSON.stringify([url, init])).not.toContain(sha1.slice(5, 12));
    expect(init?.body).toBeUndefined();
  });

  it('takes no notice of padding', async () => {
    answer(`${sha1.slice(5)}:0`);
    expect(await askPwnedPasswords('two sugars')).toBe(false);
  });

  it('lets the password through when there is no answer, and says so in the log alone', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    answer('busy', 503);
    expect(await askPwnedPasswords('two sugars')).toBe(false);
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline'));
    expect(await askPwnedPasswords('two sugars')).toBe(false);
    expect(log).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(log.mock.calls)).not.toMatch(new RegExp(`two sugars|${sha1.slice(0, 5)}`));
  });
});

describe('what is said', () => {
  it('counts the minutes the way a person would', () => {
    expect(missWords({ kind: 'waiting', minutes: 1 })).toContain('Try again in a minute,');
    expect(missWords({ kind: 'waiting', minutes: 4 })).toContain('Try again in 4 minutes,');
  });

  it('tells someone their password changed, and what to do if it was not them', () => {
    const news = { when: 'Dec 6 at 3:15 PM', site: 'https://coffee.example.com' };
    const changed = newPasswordEmail('o"<b>@example.com', { ...news, isFirst: false });
    expect(changed.subject).toBe('Your Dialed password was changed');
    expect(changed.text).toContain('was changed on Dec 6 at 3:15 PM, and every other device was signed out.');
    expect(changed.text).toContain('sign in with a code at https://coffee.example.com and choose a new one');
    expect(changed.html).not.toContain('<b>@');
    expect(newPasswordEmail('a@example.com', { ...news, isFirst: true }).subject).toBe(
      'Your Dialed password is set',
    );
  });
});
