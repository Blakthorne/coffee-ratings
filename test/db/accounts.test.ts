// What the accounts database refuses about passwords, whatever the code asks of it.
import { beforeEach, describe, expect, it } from 'vitest';
import { freshSqlite, type Sqlite } from '../../scripts/lib/databases.ts';

let sqlite: Sqlite;
const run = (sql: string, ...params: unknown[]) => sqlite.prepare(sql).run(...params);
const AT = '2026-12-06T20:15:00.000Z';
const HASH = `$scrypt$ln=14,r=8,p=5$${'a'.repeat(22)}$${'b'.repeat(43)}`;
const SHA = 'c'.repeat(64);

beforeEach(() => {
  sqlite = freshSqlite('accounts');
  run("insert into people (id, email) values (1, 'owner@example.com')");
});

describe('passwords', () => {
  const add = (hash: unknown, at: unknown = AT, person = 1) =>
    run('insert into passwords (person_id, hash, changed_at) values (?, ?, ?)', person, hash, at);

  it('are never kept as they were typed', () => {
    for (const hash of ['two sugars', 'x'.repeat(80), '$scrypt$ln=14,r=8,p=5$', null]) {
      expect(() => add(hash), String(hash)).toThrow(/constraint/i);
    }
    expect(() => add(HASH, 'today')).toThrow(/CHECK/);
    add(HASH);
  });

  it('belong to one person on the list, one each, and go when they do', () => {
    expect(() => add(HASH, AT, 99)).toThrow(/FOREIGN KEY/);
    add(HASH);
    expect(() => add(HASH)).toThrow(/UNIQUE/);
    run('delete from people where id = 1');
    expect(sqlite.prepare('select count(*) from passwords').pluck().get()).toBe(0);
  });
});

describe('misses', () => {
  const add = (hash: unknown, misses: unknown, last: unknown = AT, wait: unknown = null) =>
    run('insert into password_misses values (?, ?, ?, ?)', hash, misses, last, wait);

  it('hold a hash, a count from 1 to 100, and real moments', () => {
    expect(() => add('stranger@example.com', 1)).toThrow(/CHECK/);
    for (const misses of [0, 101, null]) expect(() => add(SHA, misses)).toThrow(/constraint/i);
    expect(() => add(SHA, 1, 'today')).toThrow(/CHECK/);
    expect(() => add(SHA, 1, AT, 'soon')).toThrow(/CHECK/);
    add(SHA, 100, AT, AT);
  });
});

describe('people', () => {
  it('have a tidy name nobody else has, or none', () => {
    const named = (name: unknown, id = 1) => run('update people set name = ? where id = ?', name, id);
    for (const bad of ['', ' Sam', 'x'.repeat(41)]) expect(() => named(bad), bad).toThrow(/CHECK/);
    run("insert into people (id, email) values (90, 'a@example.com'), (91, 'b@example.com')");
    named('Sam', 90);
    expect(() => named('SAM', 91)).toThrow(/UNIQUE/);
    named(null, 90);
    named(null, 91);
  });

  it('were offered a password at a real moment, or not yet', () => {
    const offered = (at: unknown) => run('update people set password_offered_at = ? where id = 1', at);
    expect(() => offered('once')).toThrow(/CHECK/);
    offered(AT);
    offered(null);
  });
});

describe('sessions', () => {
  it('were proved at a real moment, or not at all', () => {
    const add = (proved: unknown) =>
      run(
        'insert into sessions (token_hash, person_id, expires_at, proved_at) values (?, 1, ?, ?)',
        SHA,
        AT,
        proved,
      );
    expect(() => add('just now')).toThrow(/CHECK/);
    add(null);
  });
});
