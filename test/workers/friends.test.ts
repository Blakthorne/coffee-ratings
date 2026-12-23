// A coffee going from one real diary to another on Cloudflare's runtime, with its photos,
// and coming back as a verdict: the calls between objects, the bucket and the timer.
import {
  createExecutionContext,
  createScheduledController,
  reset,
  runInDurableObject,
} from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { AccountsObject } from '../../src/accounts/object.ts';
import worker from '../../src/worker.ts';
import { accounts, diary, ORIGIN, signedIn } from './support.ts';

beforeEach(() => reset());
afterEach(() => vi.restoreAllMocks());

/** The owner and a friend, both with names, and an email service that keeps what it is given. */
async function friends() {
  const owner = await signedIn(1);
  await owner.post('/settings/people/new', { email: 'friend@example.com' });
  const friend = await signedIn(2);
  await owner.post('/settings/name', { name: 'David' });
  await friend.post('/settings/name', { name: 'Sam' });
  const send = vi.fn().mockResolvedValue({ messageId: '1' });
  await runInDurableObject(accounts(), (object: AccountsObject) => {
    const { env } = object as unknown as { env: { EMAIL: SendEmail } };
    vi.spyOn(env.EMAIL, 'send').mockImplementation(send);
  });
  return { owner, friend, send };
}

/** A photo in someone's folder, as if they had taken it. */
async function photoOf(person: number, sha: string) {
  const customMetadata = { width: '800', height: '600' };
  await env.PHOTOS.put(`${person}/${sha}-thumb.jpg`, 'thumb');
  await env.PHOTOS.put(`${person}/${sha}.jpg`, 'full', { customMetadata });
}

const row = (id: number, sql: string) =>
  runInDurableObject(diary(id), (_object, { storage }) => storage.sql.exec(sql).toArray()[0]);
const onTheHour = () =>
  worker.scheduled(
    createScheduledController({ scheduledTime: new Date('2027-01-01T12:00:10.000Z') }),
    env,
    createExecutionContext(),
  );

it('goes there with its photos and one email, and comes back as a verdict', async () => {
  const { owner, friend, send } = await friends();
  await owner.post('/coffees', { roaster: 'North Lantern', name: 'Hambela', notes: 'blueberry' });
  const sha = 'a'.repeat(64);
  await photoOf(1, sha);
  const res = await owner.post('/coffees/1/send', { to: '2', note: 'Try this.', photo: sha });
  expect(res.headers.get('Location')).toBe('/coffees/1?done=coffee-sent');

  const home = await (await friend.send('/')).text();
  expect(home).toContain('Try this.');
  expect(home).toContain('Hambela');
  expect(home).toContain(`/photos/${sha}-thumb.jpg`);
  expect(await (await friend.send(`/photos/${sha}.jpg`)).text()).toBe('full');
  expect((await env.PHOTOS.head(`2/${sha}.jpg`))?.customMetadata).toEqual({ width: '800', height: '600' });
  expect(send.mock.calls.map(([m]) => m)).toMatchObject([
    { to: 'friend@example.com', subject: 'David sent you a coffee', text: expect.stringContaining(ORIGIN) },
  ]);
  // The email leaves what it is to be found.
  expect(JSON.stringify(send.mock.calls)).not.toContain('Hambela');

  const { id } = (await row(2, 'select id from received_coffees')) ?? {};
  await friend.post(`/received/${id}/want`, {});
  await friend.post('/coffees/1/verdict', { rating: '8', rating_half: '1' });
  await friend.post(`/received/${id}/tell`, { line: 'OK, fine.' });
  const back = await (await owner.send('/')).text();
  expect(back).toContain('Sam tried your coffee');
  expect(back).toContain('OK, fine.');
  // The rest of each diary is still nobody else's.
  await friend.post('/coffees', { roaster: 'Harbor', name: 'Kiambu' });
  expect(await (await owner.send('/coffees')).text()).not.toContain('Kiambu');
});

it('waits for the timer when the other diary cannot be reached, and arrives once', async () => {
  const { owner, friend, send } = await friends();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  await owner.post('/coffees', { roaster: 'North Lantern', name: 'Hambela' });
  await friend.send('/');
  // The friend's diary cannot take anything in for now.
  const rename = (from: string, to: string) =>
    runInDurableObject(diary(2), (_object, { storage }) => {
      storage.sql.exec(`alter table ${from} rename to ${to}`);
    });
  await rename('received_coffees', 'out_of_reach');
  await owner.post('/coffees/1/send', { to: '2' });
  expect(await row(1, 'select arrived_at from sent_coffees')).toEqual({ arrived_at: null });

  await rename('out_of_reach', 'received_coffees');
  await onTheHour();
  expect(await (await friend.send('/')).text()).toContain('A coffee for you');
  // Word that it arrived is lost, so it is sent again, and nothing doubles.
  await runInDurableObject(diary(1), (_object, { storage }) => {
    storage.sql.exec('update sent_coffees set arrived_at = null');
  });
  await onTheHour();
  expect(await row(2, 'select count(*) as n from received_coffees')).toEqual({ n: 1 });
  expect((await row(1, 'select arrived_at from sent_coffees'))?.arrived_at).not.toBeNull();
  expect(send).toHaveBeenCalledTimes(1);
});

it('arrives even when the email does not go', async () => {
  const { owner, friend, send } = await friends();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  send.mockRejectedValue(new Error('down'));
  await owner.post('/coffees', { roaster: 'North Lantern', name: 'Hambela' });
  await owner.post('/coffees/1/send', { to: '2' });
  expect((await row(1, 'select arrived_at from sent_coffees'))?.arrived_at).not.toBeNull();
  expect(await (await friend.send('/')).text()).toContain('A coffee for you');
});
