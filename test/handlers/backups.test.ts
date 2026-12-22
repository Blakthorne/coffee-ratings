import { describe, expect, it } from 'vitest';
import type { Sqlite } from '../../scripts/lib/databases.ts';
import { sqliteTarget } from '../../scripts/lib/databases.ts';
import { DIARY_TABLES, loadTables, RestoreError, type TableFile } from '../../src/backup/tables.ts';
import { freshDb, testApp, words } from '../support/app.ts';

const target = (sqlite: Sqlite) => ({
  ...sqliteTarget(sqlite),
  run: (sql: string, params: unknown[]) => void sqlite.prepare(sql).run(...params),
});

describe('backup status on Settings', () => {
  it('says none yet on a diary’s first day, without a warning', async () => {
    const { request } = await testApp();
    const page = await words(await request('/settings'));
    expect(page).toContain('None yet');
    expect(page).not.toContain('kx-banner--warning');
  });

  it('shows when the last backup ran', async () => {
    const { request } = await testApp({
      backups: { last: '2026-12-06T08:17:00.000Z', since: '2026-11-01T00:00:00.000Z' },
    });
    const page = await words(await request('/settings'));
    expect(page).toContain('Today at 3:17 AM');
    expect(page).not.toContain('kx-banner--warning');
  });

  it('warns the owner, and only the owner, when one is overdue', async () => {
    const t = await testApp({
      backups: { last: '2026-12-03T08:17:00.000Z', since: '2026-11-01T00:00:00.000Z' },
    });
    expect(await words(await t.request('/settings'))).toContain('Your last backup was 3 days ago.');
    const friend = t.as({ personId: 2, isOwner: false });
    expect(await words(await friend.request('/settings'))).not.toContain('kx-banner--warning');
  });

  it('warns when there has never been one', async () => {
    const { request } = await testApp({ backups: { last: null, since: '2026-12-01T00:00:00.000Z' } });
    expect(await words(await request('/settings'))).toContain("There's no record of a backup yet.");
  });
});

describe('reading a backup back in', () => {
  async function exported() {
    const t = await testApp();
    t.sqlite.exec(`
      insert into roasters (id, name) values (7, 'North Lantern');
      insert into coffees (id, roaster_id, name, buy_again) values (3, 7, 'Hambela', 'yes'), (4, 7, 'Café only', null);
      update coffees set verdict_rating = 15, verdict_notes = 'its own' where id = 4;
      insert into bags (id, coffee_id, opened_on, verdict_rating) values (5, 3, '2026-11-01', 14), (6, 3, '2026-12-01', 18);
      insert into brewers (id, name, family) values (2, 'V60', 'pour_over');
      insert into cups (id, kind, drank_on, coffee_id, bag_id, brewer_id, family, rating, notes)
        values (9, 'home', '2026-12-06', 3, 6, 2, 'pour_over', 17, 'Jammy "bright"');
      insert into cup_flavors (cup_id, flavor_id) select 9, id from flavors where name = 'cocoa';`);
    const file = (await (await t.request('/settings/export.json')).json()) as TableFile;
    return { t, file };
  }

  it('gives back exactly what was exported, over whatever was there', async () => {
    const { file } = await exported();
    const { sqlite } = freshDb();
    sqlite.exec("insert into roasters (id, name) values (7, 'Someone else')");
    loadTables(target(sqlite), DIARY_TABLES, file);
    for (const table of DIARY_TABLES) {
      expect(sqlite.prepare(`select * from ${table}`).all(), table).toEqual(file.tables[table]);
    }
    expect(sqlite.pragma('foreign_key_check')).toEqual([]);
  });

  it('changes nothing when the file cannot be trusted', async () => {
    const { file } = await exported();
    const broken: [string, unknown][] = [
      ['not a backup', { hello: 1 }],
      [
        'a column from the future',
        { ...file, tables: { ...file.tables, roasters: [{ id: 1, name: 'R', aura: 1 }] } },
      ],
      ['a cup with no coffee', { ...file, tables: { ...file.tables, coffees: [] } }],
    ];
    for (const [what, bad] of broken) {
      const { sqlite } = freshDb();
      sqlite.exec("insert into roasters (id, name) values (1, 'Mine')");
      expect(() => loadTables(target(sqlite), DIARY_TABLES, bad as TableFile), what).toThrow();
      expect(sqlite.prepare('select name from roasters').all(), what).toEqual([{ name: 'Mine' }]);
      expect(sqlite.prepare('select count(*) as n from flavors').get(), what).not.toEqual({ n: 0 });
    }
    expect(() => loadTables(target(freshDb().sqlite), DIARY_TABLES, {} as TableFile)).toThrow(RestoreError);
  });
});
