// Passwords on Cloudflare's own runtime, whose scrypt is not Node's, and the accounts
// database that was already live when they came.
import { evictDurableObject, reset, runInDurableObject } from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { TableFile } from '../../src/backup/tables.ts';
import { accounts, as, signedIn } from './support.ts';

const EMAIL = 'owner@example.com';
const GOOD = 'two sugars, no regrets';

const sql = (query: string) =>
  runInDurableObject(accounts(), (_object, { storage }) => storage.sql.exec(query).toArray());

beforeEach(async () => {
  await reset();
  // Nothing here may ask another site anything.
  vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response('', { status: 200 }));
});
afterEach(() => vi.restoreAllMocks());

it('are kept, let their person in, and make a guesser wait', async () => {
  const [here, there] = [await signedIn(1), await signedIn(1)];
  expect((await here.post('/settings/password', { password: GOOD })).headers.get('Location')).toBe(
    '/settings?done=password-saved',
  );
  expect((await here.send('/')).status).toBe(200);
  expect((await there.send('/')).headers.get('Location')).toBe('/sign-in');

  const attempt = (password: string) => as(null).post('/sign-in', { email: EMAIL, password });
  const res = await attempt(GOOD);
  expect(res.status).toBe(303);
  expect(res.headers.getSetCookie().join()).toMatch(/__Host-dialed_session=.+Secure/);
  for (let i = 0; i < 5; i += 1) expect((await attempt('not this one')).status).toBe(422);
  expect(await (await attempt(GOOD)).text()).toContain('Try again in a minute');
});

it('are in no backup, so a restore asks for a new one', async () => {
  const owner = await signedIn(1);
  await owner.post('/settings/password', { password: GOOD });
  await accounts().nightly('2027-01-02');
  const text = (await (await env.BACKUPS.get('nightly/accounts/2027-01-02.json'))?.text()) ?? '';
  expect(text).toContain(EMAIL);
  expect(text).not.toContain('scrypt');
  await env.BACKUPS.put('restore/accounts.json', text);
  await accounts().restore();
  expect(await sql('select * from passwords')).toEqual([]);
  expect((await as(null).post('/sign-in', { email: EMAIL, password: GOOD })).status).toBe(422);
});

it('come to an accounts database already in use, copied aside first, with everyone still signed in', async () => {
  const owner = await signedIn(1);
  await owner.post('/settings/people/new', { email: 'friend@example.com' });
  // Back to how it was before there were passwords.
  await sql(`
    drop table passwords;
    drop table password_misses;
    alter table sessions drop column proved_at;
    alter table people drop column password_offered_at;
    delete from schema_migrations where version = '20261222140000'`);
  await evictDurableObject(accounts());
  expect((await owner.send('/settings')).status).toBe(200);
  expect(await sql('select email from people order by id')).toEqual([
    { email: EMAIL },
    { email: 'friend@example.com' },
  ]);
  expect((await owner.post('/settings/password', { password: GOOD })).status).toBe(303);

  const [aside] = (await env.BACKUPS.list({ prefix: 'before/accounts/' })).objects;
  const copy = await (await env.BACKUPS.get(aside?.key ?? ''))?.json<TableFile>();
  expect(copy?.tables.people).toHaveLength(2);
});
