// In a file of its own: the diary it breaks cannot be cleared away for another test.
import { evictDurableObject, runInDurableObject } from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import { expect, it, vi } from 'vitest';
import type { TableFile } from '../../src/backup/tables.ts';
import { diary, signedIn } from './support.ts';

it('copies a diary aside before a migration, and meets one that fails kindly', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const owner = await signedIn(1);
  await owner.post('/coffees', { roaster: 'North Lantern', name: 'Hambela' });
  // The newest migration looks not yet applied; running it again cannot work.
  await runInDurableObject(diary(1), (_object, { storage }) => {
    const newest = '(select max(version) from schema_migrations)';
    storage.sql.exec(`delete from schema_migrations where version = ${newest}`);
  });
  await evictDurableObject(diary(1));
  const res = await owner.send('/coffees');
  expect(res.status).toBe(500);
  expect(await res.text()).toContain('Dialed tripped over this one');
  const [aside] = (await env.BACKUPS.list({ prefix: 'before/1/' })).objects;
  const copy = await (await env.BACKUPS.get(aside?.key ?? ''))?.json<TableFile>();
  expect(copy?.tables.coffees).toMatchObject([{ name: 'Hambela' }]);
});
