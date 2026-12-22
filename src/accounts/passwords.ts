// What a password has to be, how it is kept, and what is said about it.
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

export const MIN_PASSWORD = 8;
const MAX_PASSWORD = 128;

export const PASSWORD_HINT = `At least ${MIN_PASSWORD} characters. A short sentence works well.`;

// ---------- keeping one ----------
// scrypt, because Cloudflare's runtime has no argon2. These settings are one of the equal
// choices in OWASP's Password Storage Cheat Sheet, and the one of them that uses 16 MB:
// a Worker has 128 MB for everything it is doing.
const COST = { ln: 14, r: 8, p: 5 };
const KEY_BYTES = 32;

/** The same letters typed on two keyboards can arrive as different bytes; this evens them out. */
const bytesOf = (password: string) => Buffer.from(password.normalize('NFKC'), 'utf8');

const derive = (password: string, salt: Buffer, { ln, r, p }: typeof COST, length: number) =>
  new Promise<Buffer>((resolve, reject) => {
    const options = { N: 2 ** ln, r, p, maxmem: 64 * 1024 * 1024 };
    scrypt(bytesOf(password), salt, length, options, (err, key) => (err ? reject(err) : resolve(key)));
  });

const b64 = (bytes: Buffer) => bytes.toString('base64').replace(/=+$/, '');

/** $scrypt$ln=14,r=8,p=5$<salt>$<key>: everything needed to check it, and nothing to undo it. */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await derive(password, salt, COST, KEY_BYTES);
  return `$scrypt$ln=${COST.ln},r=${COST.r},p=${COST.p}$${b64(salt)}$${b64(key)}`;
}

/**
 * Whether a password is the one that was hashed. With nothing to compare it does the same
 * work and says no, so the time taken never tells whether there was a password at all.
 */
export async function verifyPassword(password: string, stored: string | null): Promise<boolean> {
  const parts = /^\$scrypt\$ln=(\d+),r=(\d+),p=(\d+)\$([A-Za-z0-9+/]+)\$([A-Za-z0-9+/]+)$/.exec(stored ?? '');
  if (!parts) {
    await derive(password, randomBytes(16), COST, KEY_BYTES);
    return false;
  }
  const [, ln, r, p, salt = '', key = ''] = parts;
  const expected = Buffer.from(key, 'base64');
  const cost = { ln: Number(ln), r: Number(r), p: Number(p) };
  const actual = await derive(password, Buffer.from(salt, 'base64'), cost, expected.length);
  return timingSafeEqual(actual, expected);
}

// ---------- choosing one ----------
/** Whether a password is known from a leak somewhere else. */
export type LeakCheck = (password: string) => Promise<boolean>;

/**
 * Asks Have I Been Pwned, which is free and needs no key. It is sent the first five
 * characters of the password's SHA-1, which about a thousand leaked passwords share, and
 * answers with the rest of each; which one was meant never leaves here. If it cannot be
 * asked, the password is let through: a site that is down must not keep anyone out.
 */
export const askPwnedPasswords: LeakCheck = async (password) => {
  const sha1 = createHash('sha1').update(password, 'utf8').digest('hex').toUpperCase();
  try {
    const res = await fetch(`https://api.pwnedpasswords.com/range/${sha1.slice(0, 5)}`, {
      // Padding hides how many it found; its made-up lines have a count of 0.
      headers: { 'Add-Padding': 'true', 'User-Agent': 'password-check' },
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) throw new Error(`it answered ${res.status}`);
    const rest = sha1.slice(5);
    return (await res.text()).split(/\r?\n/).some((line) => {
      const [suffix, count] = line.split(':');
      return suffix === rest && Number(count) > 0;
    });
  } catch (err) {
    console.error('Leaked passwords could not be checked:', err instanceof Error ? err.message : err);
    return false;
  }
};

/** What stands in the way of using this as a new password, in a sentence, or null. */
export async function whyNotPassword(
  password: string,
  email: string,
  isLeaked: LeakCheck,
): Promise<string | null> {
  const length = [...password].length;
  if (length === 0) return 'Choose a password first. A short sentence works well.';
  if (length < MIN_PASSWORD) {
    return `That one's a little short. Make it at least ${MIN_PASSWORD} characters.`;
  }
  if (length > MAX_PASSWORD) return `That's a little long. Keep it under ${MAX_PASSWORD} characters.`;
  const lower = password.trim().toLowerCase();
  if (lower === email || lower === email.split('@')[0]) {
    return "That's your email address, so it would be easy to guess. Try something else.";
  }
  if (await isLeaked(password)) {
    return 'That one has turned up in a leak from another site, so it would be easy to guess. Try a different one.';
  }
  return null;
}

// ---------- getting it wrong ----------
/** Misses in a row before each further try has to wait. */
export const MISSES_BEFORE_WAIT = 5;
export const LONGEST_WAIT_MINUTES = 15;
/** Misses in a row after which the password is no use until a new one is chosen. */
export const MISSES_BEFORE_STOP = 100;

export type Miss = { kind: 'wrong' } | { kind: 'stopped' } | { kind: 'waiting'; minutes: number };

export function missWords(miss: Miss): string {
  if (miss.kind === 'wrong') {
    return "That email and password don't go together. Give it another try, or have a code emailed.";
  }
  if (miss.kind === 'stopped') {
    return "That's too many misses to go on with this password. Have a code emailed, then choose a new one.";
  }
  const wait = miss.minutes === 1 ? 'a minute' : `${miss.minutes} minutes`;
  return `That's a few misses in a row. Try again in ${wait}, or have a code emailed now.`;
}
