// The real Worker on Cloudflare's runtime: two people signing in, each reaching their own
// diary and nothing else, and the nightly backup and its way back.
import {
  createExecutionContext,
  createScheduledController,
  evictDurableObject,
  reset,
  runInDurableObject,
} from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AccountsObject } from '../../src/accounts/object.ts';
import type { TableFile } from '../../src/backup/tables.ts';
import type { Db } from '../../src/db/client.ts';
import worker from '../../src/worker.ts';
import { accounts, as, diary, fetchWorker, ORIGIN, signedIn, startSession } from './support.ts';

/** The owner, and a friend the owner has added. */
async function twoPeople() {
  const owner = await signedIn(1);
  await owner.post('/settings/people/new', { email: 'friend@example.com' });
  return { owner, friend: await signedIn(2) };
}

const timerAt = (iso: string) =>
  worker.scheduled(
    createScheduledController({ scheduledTime: new Date(iso) }),
    env,
    createExecutionContext(),
  );
const stored = async <T = TableFile>(key: string) => (await env.BACKUPS.get(key))?.json<T>();

beforeEach(() => reset());
afterEach(() => vi.restoreAllMocks());

describe('the way in', () => {
  it('sends anyone not signed in to sign in, and back to where they were going', async () => {
    const res = await as(null).send('/coffees?q=kenya');
    expect(res.status).toBe(303);
    expect(res.headers.get('Location')).toBe('/sign-in?next=%2Fcoffees%3Fq%3Dkenya');
    expect(res.headers.get('Content-Security-Policy')).toContain("default-src 'self'");
    expect((await as('made-up').send('/')).headers.get('Location')).toBe('/sign-in');
    const htmx = await as(null).send('/cups', { method: 'POST', headers: { 'HX-Request': 'true' } });
    expect(htmx.headers.get('HX-Redirect')).toBe('/sign-in');
    expect((await as(null).send('/sign-in')).status).toBe(200);
    expect(await (await as(null).send('/health')).json()).toEqual({ status: 'ok' });
  });

  it('only answers on https', async () => {
    const res = await fetchWorker(
      new Request('http://coffee.example.com/coffees?q=1', { redirect: 'manual' }),
    );
    expect(res.status).toBe(301);
    expect(res.headers.get('Location')).toBe('https://coffee.example.com/coffees?q=1');
  });

  it('emails a code, and tells nobody but the log if that goes wrong', async () => {
    const send = vi.fn().mockResolvedValueOnce({ messageId: '1' });
    send.mockRejectedValueOnce(Object.assign(new Error('to owner@example.com'), { code: 'E_NOPE' }));
    await runInDurableObject(accounts(), (object: AccountsObject) => {
      const { env } = object as unknown as { env: { EMAIL: SendEmail } };
      vi.spyOn(env.EMAIL, 'send').mockImplementation(send);
    });
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    const sent = await as(null).post('/sign-in/email', { email: 'owner@example.com' });
    const lost = await as(null).post('/sign-in/email', { email: 'owner@example.com' });
    expect([sent.status, lost.status]).toEqual([303, 303]);
    expect(lost.headers.get('Location')).toBe(sent.headers.get('Location'));
    expect(send.mock.calls[0]?.[0]).toMatchObject({
      to: 'owner@example.com',
      from: { email: 'sign-in@example.com', name: 'Dialed' },
      subject: expect.stringMatching(/^\d{6} is your Dialed code$/),
    });
    expect(JSON.stringify(logged.mock.calls)).toContain('E_NOPE');
    expect(JSON.stringify(logged.mock.calls)).not.toContain('owner@example.com');
  });
});

describe('someone hammering the sign-in page', () => {
  it('is told to wait, and nobody else is', async () => {
    const from = (ip: string) =>
      as(null).send('/sign-in/email', {
        method: 'POST',
        body: new URLSearchParams({ email: 'nobody@example.com' }),
        headers: { 'CF-Connecting-IP': ip },
      });
    const statuses: number[] = [];
    for (let i = 0; i < 31; i += 1) statuses.push((await from('192.0.2.1')).status);
    expect(statuses.slice(0, 30).every((s) => s === 303)).toBe(true);
    expect(statuses[30]).toBe(429);
    expect((await from('192.0.2.2')).status).toBe(303);
  });
});

describe('two people', () => {
  it('each have a diary of their own', async () => {
    const { owner, friend } = await twoPeople();
    await owner.post('/coffees', { roaster: 'North Lantern', name: 'Hambela' });
    await friend.post('/coffees', { roaster: 'Harbor', name: 'Kiambu' });
    const mine = await (await owner.send('/coffees')).text();
    const theirs = await (await friend.send('/coffees')).text();
    expect(mine).toContain('Hambela');
    expect(mine).not.toContain('Kiambu');
    expect(theirs).toContain('Kiambu');
    expect(theirs).not.toContain('Hambela');
    // Both are coffee number 1, each in their own database.
    expect(await (await friend.send('/coffees/1')).text()).toContain('Kiambu');
    expect((await friend.send('/settings/people')).status).toBe(404);
  });

  it('and a diary refuses anyone but its own person', async () => {
    const { friend } = await twoPeople();
    await friend.send('/');
    const session = await accounts().checkSession(await startSession(2));
    if (!session) throw new Error('no session');
    await expect(
      runInDurableObject(diary(1), (object) => object.serve(new Request(`${ORIGIN}/`), session.who)),
    ).rejects.toThrow('not this person');
  });

  it('and one who is let go is out at once', async () => {
    const { owner, friend } = await twoPeople();
    expect((await friend.send('/')).status).toBe(200);
    await owner.post('/settings/people/2/remove', {});
    expect((await friend.send('/')).headers.get('Location')).toBe('/sign-in');
  });
});

describe('the database inside a diary', () => {
  it('saves a form whole or not at all', async () => {
    const owner = await signedIn(1);
    await owner.send('/');
    const left = await runInDurableObject(diary(1), async (object, state) => {
      const { db } = object as unknown as { db: Db };
      await state.storage
        .transaction(async () => {
          await db.insertInto('roasters').values({ name: 'Half saved' }).execute();
          throw new Error('stop');
        })
        .catch(() => {});
      return db.selectFrom('roasters').selectAll().execute();
    });
    expect(left).toEqual([]);
  });

  it('is still there after the object has slept', async () => {
    const owner = await signedIn(1);
    await owner.post('/coffees', { roaster: 'North Lantern', name: 'Hambela' });
    await evictDurableObject(diary(1));
    await evictDurableObject(accounts());
    expect(await (await owner.send('/coffees')).text()).toContain('Hambela');
  });

  it('is brought up to date from before coffees could be sent, with a copy put aside', async () => {
    const owner = await signedIn(1);
    await owner.post('/coffees', { roaster: 'North Lantern', name: 'Hambela' });
    // The diary as it was before that migration: neither table, and no record of it.
    await runInDurableObject(diary(1), (_object, { storage }) => {
      storage.sql.exec('drop table sent_coffees');
      storage.sql.exec('drop table received_coffees');
      storage.sql.exec("delete from schema_migrations where version = '20261223030000'");
    });
    await evictDurableObject(diary(1));
    expect(await (await owner.send('/coffees/1')).text()).toContain('Send to a friend');
    const [aside] = (await env.BACKUPS.list({ prefix: 'before/1/' })).objects;
    const copy = await stored(aside?.key ?? '');
    expect(copy?.tables.coffees).toMatchObject([{ name: 'Hambela' }]);
    expect(copy?.tables).not.toHaveProperty('sent_coffees');
  });

  it('refuses a bad row, by the same rules as ever', async () => {
    const owner = await signedIn(1);
    await owner.send('/');
    await runInDurableObject(diary(1), (_object, { storage }) => {
      const run = (sql: string) => () => storage.sql.exec(sql);
      expect(run("insert into coffees (roaster_id, name) values (99, 'x')")).toThrow('FOREIGN KEY');
      expect(run("insert into roasters (name, country) values ('x', 'usa')")).toThrow('CHECK');
      expect(run("insert into places (name, is_favorite) values ('x', 2)")).toThrow('CHECK');
    });
  });

  it('takes a search longer than Cloudflare lets LIKE be', async () => {
    const owner = await signedIn(1);
    await owner.post('/coffees', { roaster: 'North Lantern', name: 'Hambela' });
    const long = await owner.send(`/coffees?q=${'kenya '.repeat(40)}`);
    expect(long.status).toBe(200);
    expect(await (await owner.send('/coffees?q=LANTERN')).text()).toContain('Hambela');
  });
});

describe('weights and times', () => {
  const asked = (id: number) =>
    runInDurableObject(
      diary(id),
      (_object, { storage }) => storage.sql.exec('select weights_and_times as n from settings').one().n,
    );

  it('start off in a new diary', async () => {
    const owner = await signedIn(1);
    await owner.send('/');
    expect(await asked(1)).toBe(0);
  });

  it('stay on in a diary that was here before there was a choice', async () => {
    const owner = await signedIn(1);
    await owner.post('/coffees', { roaster: 'North Lantern', name: 'Hambela' });
    // The diary as it was before the migration that adds the switch.
    await runInDurableObject(diary(1), (_object, { storage }) => {
      storage.sql.exec('alter table settings drop column weights_and_times');
      storage.sql.exec("delete from brew_families where code = 'drip'");
      storage.sql.exec("delete from schema_migrations where version = '20261222034455'");
    });
    await evictDurableObject(diary(1));
    expect(await (await owner.send('/coffees')).text()).toContain('Hambela');
    expect(await asked(1)).toBe(1);
  });
});

describe('backups', () => {
  it('are made for everyone at night, and at no other hour', async () => {
    const { owner, friend } = await twoPeople();
    await owner.post('/coffees', { roaster: 'North Lantern', name: 'Hambela' });
    await friend.send('/');
    await timerAt('2027-01-01T09:00:10.000Z');
    expect((await env.BACKUPS.list({ prefix: 'nightly/' })).objects).toEqual([]);
    await timerAt('2027-01-01T08:00:10.000Z');
    const keys = (await env.BACKUPS.list()).objects.map((o) => o.key);
    expect(keys).toEqual([
      'monthly/1/2027-01.json',
      'monthly/2/2027-01.json',
      'monthly/accounts/2027-01.json',
      'nightly/1/2027-01-01.json',
      'nightly/2/2027-01-01.json',
      'nightly/accounts/2027-01-01.json',
    ]);
    expect((await stored('nightly/1/2027-01-01.json'))?.tables.coffees).toMatchObject([{ name: 'Hambela' }]);
    const people = await stored('nightly/accounts/2027-01-01.json');
    expect(people?.tables.people).toHaveLength(2);
    expect(Object.keys(people?.tables ?? {})).toEqual(['people', 'passkeys']);
    expect(await (await owner.send('/settings')).text()).not.toContain('None yet');
  });

  it('go back in when put in restore/, with what was there kept aside', async () => {
    const owner = await signedIn(1);
    await owner.post('/coffees', { roaster: 'North Lantern', name: 'Hambela' });
    const file = await (await owner.send('/settings/export.json')).text();
    await owner.post('/coffees/1/delete', {});
    await owner.post('/coffees', { roaster: 'Harbor', name: 'Added since' });
    await env.BACKUPS.put('restore/1.json', file);
    await timerAt('2027-01-01T12:00:10.000Z');
    const page = await (await owner.send('/coffees')).text();
    expect(page).toContain('Hambela');
    expect(page).not.toContain('Added since');
    expect(await env.BACKUPS.head('restore/1.json')).toBeNull();
    const [aside] = (await env.BACKUPS.list({ prefix: 'before/1/' })).objects;
    expect((await stored(aside?.key ?? ''))?.tables.coffees).toMatchObject([{ name: 'Added since' }]);
  });

  it('fill a diary opened for the first time', async () => {
    const file = {
      app: 'Dialed',
      format: 1,
      exportedAt: '',
      tables: {
        settings: [{ id: 1, temperature_unit: 'F', currency: 'USD', time_zone: 'America/New_York' }],
        roasters: [{ id: 4, name: 'From the old server' }],
      },
    };
    await env.BACKUPS.put('restore/1.json', JSON.stringify(file));
    const owner = await signedIn(1);
    expect(await (await owner.send('/settings')).text()).toContain('°F');
    expect(await (await owner.send('/roasters/4/edit')).text()).toContain('From the old server');
    // A backup from before the switch was made by someone who was asked for every number.
    expect(await (await owner.send('/gear')).text()).toMatch(/name="weights_and_times" value="1" checked/);
  });

  it('change nothing when the file is no good, and stay to be looked at', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    const owner = await signedIn(1);
    await owner.post('/coffees', { roaster: 'North Lantern', name: 'Hambela' });
    await env.BACKUPS.put('restore/1.json', '{"app":"Dialed","format":1,"tables":{"coffees":[{"id":1}]}}');
    await timerAt('2027-01-01T12:00:10.000Z');
    expect(await (await owner.send('/coffees')).text()).toContain('Hambela');
    expect(await env.BACKUPS.head('restore/1.json')).not.toBeNull();
    expect(JSON.stringify(logged.mock.calls)).toContain('refused');
  });

  it('bring passkeys back with the people they belong to', async () => {
    await twoPeople();
    await runInDurableObject(accounts(), (_object, { storage }) => {
      storage.sql.exec(
        "insert into passkeys (id, person_id, public_key, label) values ('k', 2, x'00ff10', 'Phone')",
      );
    });
    await accounts().nightly('2027-01-02');
    const [backup] = (await env.BACKUPS.list({ prefix: 'nightly/accounts/' })).objects;
    await env.BACKUPS.put(
      'restore/accounts.json',
      (await (await env.BACKUPS.get(backup?.key ?? ''))?.text()) ?? '',
    );
    await runInDurableObject(
      accounts(),
      (_object, { storage }) => void storage.sql.exec('delete from passkeys'),
    );
    await accounts().restore();
    const key = await runInDurableObject(accounts(), (_object, { storage }) =>
      storage.sql.exec("select person_id, hex(public_key) as k from passkeys where id = 'k'").toArray(),
    );
    expect(key).toEqual([{ person_id: 2, k: '00FF10' }]);
  });
});
