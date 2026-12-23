// Every rule the schema enforces, shown refusing a bad row. If a form ever lets a bad
// value through, the database still says no.
import { beforeEach, describe, expect, it } from 'vitest';
import type { Sqlite } from '../../scripts/lib/databases.ts';
import { freshDb } from '../support/app.ts';

let sqlite: Sqlite;
const run = (sql: string, ...params: unknown[]) => sqlite.prepare(sql).run(...params);

beforeEach(() => {
  sqlite = freshDb().sqlite;
  run("insert into roasters (id, name) values (1, 'North Lantern')");
  run("insert into coffees (id, roaster_id, name) values (1, 1, 'Hambela Natural'), (2, 1, 'Kiamabara AA')");
  run('insert into bags (id, coffee_id) values (1, 1), (2, 2)');
  run("insert into brewers (id, name, family) values (1, 'V60', 'pour_over'), (2, 'Cometeer', 'capsule')");
  run("insert into grinders (id, name, grind_kind, grind_bases) values (1, 'K-Ultra', 'dotted', '10,10')");
  run("insert into places (id, name) values (1, 'Corner Counter')");
});

const homeCup = (extra = '', values = '') =>
  run(
    `insert into cups (kind, drank_on, coffee_id, bag_id, brewer_id, family${extra})
     values ('home', '2026-12-06', 1, 1, 1, 'pour_over'${values})`,
  );

describe('connection settings', () => {
  it('enforces foreign keys on every connection', () => {
    expect(sqlite.pragma('foreign_keys', { simple: true })).toBe(1);
    expect(() => run("insert into coffees (roaster_id, name) values (99, 'Ghost')")).toThrow(/FOREIGN KEY/);
  });
});

describe('settings', () => {
  it('takes weights and times as on or off, and nothing else', () => {
    expect(sqlite.prepare('select weights_and_times from settings').pluck().get()).toBe(1);
    expect(() => run('update settings set weights_and_times = 0')).not.toThrow();
    expect(() => run('update settings set weights_and_times = 2')).toThrow(/CHECK/);
    expect(() => run('update settings set weights_and_times = null')).toThrow(/NOT NULL/);
  });
});

describe('brewers', () => {
  it('can be a drip machine, but not a kind nobody has heard of', () => {
    expect(() => run("insert into brewers (name, family) values ('Mr. Coffee', 'drip')")).not.toThrow();
    expect(() => run("insert into brewers (name, family) values ('Mystery', 'percolator')")).toThrow(
      /FOREIGN KEY/,
    );
  });
});

describe('cups', () => {
  it('accepts a proper home cup', () => {
    expect(() => homeCup(', dose_dg, water_dg, rating', ', 180, 2900, 17')).not.toThrow();
  });

  it('refuses a home cup without a bag or brewer', () => {
    expect(() =>
      run(
        "insert into cups (kind, drank_on, coffee_id, brewer_id, family) values ('home', '2026-12-06', 1, 1, 'pour_over')",
      ),
    ).toThrow(/CHECK/);
    expect(() =>
      run("insert into cups (kind, drank_on, coffee_id, bag_id) values ('home', '2026-12-06', 1, 1)"),
    ).toThrow(/CHECK/);
  });

  it("refuses a cup whose coffee doesn't match its bag", () => {
    expect(() =>
      run(
        "insert into cups (kind, drank_on, coffee_id, bag_id, brewer_id, family) values ('home', '2026-12-06', 2, 1, 1, 'pour_over')",
      ),
    ).toThrow(/FOREIGN KEY/);
  });

  it("refuses a family that isn't the brewer's", () => {
    expect(() =>
      run(
        "insert into cups (kind, drank_on, coffee_id, bag_id, brewer_id, family) values ('home', '2026-12-06', 1, 1, 1, 'espresso')",
      ),
    ).toThrow(/FOREIGN KEY/);
  });

  it('refuses a dose or grind on a capsule cup', () => {
    expect(() =>
      run(
        "insert into cups (kind, drank_on, coffee_id, bag_id, brewer_id, family, dose_dg) values ('home', '2026-12-06', 1, 1, 2, 'capsule', 180)",
      ),
    ).toThrow(/CHECK/);
    expect(() =>
      run(
        "insert into cups (kind, drank_on, coffee_id, bag_id, brewer_id, family, grinder_id, grind_text) values ('home', '2026-12-06', 1, 1, 2, 'capsule', 1, '0.8.1')",
      ),
    ).toThrow(/CHECK/);
  });

  it('refuses recipe numbers on a café cup, and needs a place and a drink', () => {
    expect(() =>
      run("insert into cups (kind, drank_on, place_id, drink) values ('cafe', '2026-12-06', 1, 'cortado')"),
    ).not.toThrow();
    expect(() =>
      run(
        "insert into cups (kind, drank_on, place_id, drink, dose_dg) values ('cafe', '2026-12-06', 1, 'cortado', 180)",
      ),
    ).toThrow(/CHECK/);
    expect(() =>
      run("insert into cups (kind, drank_on, drink) values ('cafe', '2026-12-06', 'cortado')"),
    ).toThrow(/CHECK/);
    expect(() => run("insert into cups (kind, drank_on, place_id) values ('cafe', '2026-12-06', 1)")).toThrow(
      /CHECK/,
    );
  });

  it('refuses a price on a home cup and a price without a currency', () => {
    expect(() => homeCup(', price_cents, price_currency', ", 450, 'USD'")).toThrow(/CHECK/);
    expect(() =>
      run(
        "insert into cups (kind, drank_on, place_id, drink, price_cents) values ('cafe', '2026-12-06', 1, 'latte', 450)",
      ),
    ).toThrow(/CHECK/);
  });

  it('keeps ratings on the half-point scale', () => {
    expect(() => homeCup(', rating', ', 21')).toThrow(/CHECK/);
    expect(() => homeCup(', rating', ', 1')).toThrow(/CHECK/);
    expect(() => homeCup(', rating', ', 2')).not.toThrow();
  });

  it('refuses a date that does not exist and a malformed time', () => {
    expect(() =>
      run("insert into cups (kind, drank_on, place_id, drink) values ('cafe', '2026-02-30', 1, 'latte')"),
    ).toThrow(/CHECK/);
    expect(() =>
      run(
        "insert into cups (kind, drank_on, drank_time, place_id, drink) values ('cafe', '2026-12-06', '7:30', 1, 'latte')",
      ),
    ).toThrow(/CHECK/);
  });

  it('refuses a grind step count without its setting and grinder', () => {
    expect(() => homeCup(', grind_value', ', 81')).toThrow(/CHECK/);
    expect(() => homeCup(', grinder_id, grind_text, grind_value', ", 1, '0.8.1', 81")).not.toThrow();
  });
});

describe('gear', () => {
  it("freezes a grinder's notation once cups use it", () => {
    homeCup(', grinder_id, grind_text, grind_value', ", 1, '0.8.1', 81");
    expect(() => run("update grinders set grind_bases = '10,3' where id = 1")).toThrow(
      /grinder_format_in_use/,
    );
    expect(() => run("update grinders set name = 'K-Ultra 2' where id = 1")).not.toThrow();
  });

  it('needs the notation fields that match the kind', () => {
    expect(() => run("insert into grinders (name, grind_kind) values ('Bad', 'number')")).toThrow(/CHECK/);
    expect(() =>
      run(
        "insert into grinders (name, grind_kind, grind_step_milli, grind_bases) values ('Bad', 'number', 500, '10')",
      ),
    ).toThrow(/CHECK/);
    expect(() =>
      run("insert into grinders (name, grind_kind, grind_bases) values ('Bad', 'dotted', '10;10')"),
    ).toThrow(/CHECK/);
  });
});

describe('catalog', () => {
  it('refuses a duplicate coffee from the same roaster and harvest', () => {
    expect(() => run("insert into coffees (roaster_id, name) values (1, 'hambela natural')")).toThrow(
      /UNIQUE/,
    );
    expect(() =>
      run("insert into coffees (roaster_id, name, harvest) values (1, 'Hambela Natural', '2026')"),
    ).not.toThrow();
  });

  it('keeps country codes and bag sizes sane', () => {
    expect(() => run("insert into roasters (name, country) values ('Bad', 'usa')")).toThrow(/CHECK/);
    expect(() => run('insert into bags (coffee_id, size_g, unit_count) values (1, 250, 8)')).toThrow(/CHECK/);
    expect(() => run('insert into bags (coffee_id, price_cents) values (1, 2150)')).toThrow(/CHECK/);
  });
});

describe('names typed for Other', () => {
  const long = 'x'.repeat(81);

  it("keeps a coffee's process name only while its process is Other, and never blank", () => {
    const add = (process: string | null, processOther: string) =>
      run(
        "insert into coffees (roaster_id, name, process, process_other) values (1, 'Finca Lactica', ?, ?)",
        process,
        processOther,
      );
    expect(() => add('washed', 'Lactic')).toThrow(/CHECK/);
    expect(() => add(null, 'Lactic')).toThrow(/CHECK/);
    expect(() => add('other', '')).toThrow(/CHECK/);
    expect(() => add('other', '   ')).toThrow(/CHECK/);
    expect(() => add('other', long)).toThrow(/CHECK/);
    expect(() => add('other', 'Lactic')).not.toThrow();
    expect(() => run("update coffees set process = 'washed' where name = 'Finca Lactica'")).toThrow(/CHECK/);
  });

  it("keeps a cup's drink and milk names only while they are on Other, and never blank", () => {
    const cafe = (
      drink: string | null,
      drinkOther: string | null,
      milk: string | null,
      milkOther: string | null,
    ) =>
      run(
        `insert into cups (kind, drank_on, place_id, drink, drink_other, milk, milk_other)
         values ('cafe', '2026-12-06', 1, ?, ?, ?, ?)`,
        drink,
        drinkOther,
        milk,
        milkOther,
      );
    expect(() => cafe('cortado', 'Cortadito', null, null)).toThrow(/CHECK/);
    expect(() => cafe('other', '', null, null)).toThrow(/CHECK/);
    expect(() => cafe('other', long, null, null)).toThrow(/CHECK/);
    expect(() => cafe('latte', null, 'oat', 'Coconut')).toThrow(/CHECK/);
    expect(() => cafe('latte', null, null, 'Coconut')).toThrow(/CHECK/);
    expect(() => cafe('latte', null, 'other', '')).toThrow(/CHECK/);
    expect(() => cafe('latte', null, 'other', long)).toThrow(/CHECK/);
    expect(() => cafe('other', 'Cortadito', 'other', 'Coconut')).not.toThrow();
    expect(() => homeCup(', drink, drink_other', ", 'other', 'Gibraltar'")).not.toThrow();
  });

  it("keeps a recipe's drink and milk names only while they are on Other, and never blank", () => {
    const recipe = (
      drink: string | null,
      drinkOther: string | null,
      milk: string | null,
      milkOther: string | null,
    ) =>
      run(
        `insert into recipes (name, family, drink, drink_other, milk, milk_other)
         values ('Recipe ' || (select count(*) + 1 from recipes), 'espresso', ?, ?, ?, ?)`,
        drink,
        drinkOther,
        milk,
        milkOther,
      );
    expect(() => recipe('cortado', 'Cortadito', null, null)).toThrow(/CHECK/);
    expect(() => recipe('other', '', null, null)).toThrow(/CHECK/);
    expect(() => recipe('other', long, null, null)).toThrow(/CHECK/);
    expect(() => recipe('latte', null, 'oat', 'Coconut')).toThrow(/CHECK/);
    expect(() => recipe('latte', null, 'other', '')).toThrow(/CHECK/);
    expect(() => recipe('latte', null, 'other', long)).toThrow(/CHECK/);
    expect(() => recipe('other', 'Gibraltar', 'other', 'Macadamia')).not.toThrow();
  });
});

describe('bag verdicts', () => {
  const coffee = () =>
    sqlite.prepare('select verdict_rating as rating, verdict_notes as notes from coffees where id = 1').get();

  it('keeps a verdict on the same scale as a rating', () => {
    expect(() => run('update bags set verdict_rating = 17 where id = 1')).not.toThrow();
    expect(() => run('update bags set verdict_rating = 21 where id = 1')).toThrow(/CHECK/);
    expect(() => run('update bags set verdict_rating = 1 where id = 1')).toThrow(/CHECK/);
  });

  it("copies the newest bag's verdict to its coffee, and keeps the copy true", () => {
    run(
      "update bags set opened_on = '2026-11-01', verdict_rating = 14, verdict_notes = 'Flat.' where id = 1",
    );
    expect(coffee()).toEqual({ rating: 14, notes: 'Flat.' });
    // A newer bag with a verdict takes over; an older one never does.
    run(
      "insert into bags (id, coffee_id, opened_on, verdict_rating, verdict_notes) values (3, 1, '2026-12-01', 18, 'Jammy.')",
    );
    expect(coffee()).toEqual({ rating: 18, notes: 'Jammy.' });
    run("insert into bags (id, coffee_id, opened_on, verdict_rating) values (4, 1, '2026-10-01', 10)");
    expect(coffee()).toEqual({ rating: 18, notes: 'Jammy.' });
    // A newer bag with no verdict changes nothing.
    run("insert into bags (id, coffee_id, opened_on) values (5, 1, '2026-12-09')");
    expect(coffee()).toEqual({ rating: 18, notes: 'Jammy.' });
    // Which bag is newest follows its dates.
    run("update bags set opened_on = '2026-12-10' where id = 1");
    expect(coffee()).toEqual({ rating: 14, notes: 'Flat.' });
    // Taking a verdict back, or deleting its bag, leaves the next newest.
    run('update bags set verdict_rating = null, verdict_notes = null where id = 1');
    expect(coffee()).toEqual({ rating: 18, notes: 'Jammy.' });
    run('delete from bags where id = 3');
    expect(coffee()).toEqual({ rating: 10, notes: null });
    run('delete from bags where id = 4');
    expect(coffee()).toEqual({ rating: null, notes: null });
  });

  it('leaves alone the verdict of a coffee whose bags have never had one', () => {
    run("update coffees set verdict_rating = 16, verdict_notes = 'Had it at a café.' where id = 1");
    run("update bags set opened_on = '2026-12-01' where id = 1");
    run("insert into bags (id, coffee_id, opened_on) values (3, 1, '2026-12-05')");
    run('delete from bags where id = 3');
    expect(coffee()).toEqual({ rating: 16, notes: 'Had it at a café.' });
  });
});

const ID = 'a'.repeat(32);
const AT = '2026-12-06T20:15:00.000Z';
/** Adds a row from column names and values, over what a good row has. */
const adder = (table: string, good: Record<string, unknown>) => (row: Record<string, unknown>) => {
  const all = { ...good, ...row };
  const columns = Object.keys(all);
  return run(
    `insert into ${table} (${columns.join(', ')}) values (${columns.map(() => '?').join(', ')})`,
    ...Object.values(all),
  );
};

describe('a coffee sent to a friend', () => {
  const add = adder('sent_coffees', {
    ...{ id: ID, coffee_id: 1, from_name: 'David', to_person: 2, to_name: 'Sam' },
    ...{ parcel: '{}', site: 'https://coffee.example.com', sent_at: AT },
  });

  it('has a proper id, names, a parcel that can be opened, and one source', () => {
    homeCup();
    for (const bad of [
      { id: 'one' },
      { from_name: ' ' },
      { to_name: 'x'.repeat(41) },
      { to_person: 0 },
      { parcel: 'not json' },
      { site: 'coffee.example.com' },
      { sent_at: 'today' },
      { arrived_at: 'soon' },
      { coffee_id: 1, cup_id: 1 },
    ]) {
      expect(() => add(bad), JSON.stringify(bad)).toThrow(/CHECK/);
    }
    expect(() => add({ coffee_id: 99 })).toThrow(/FOREIGN KEY/);
    expect(() => add({})).not.toThrow();
  });

  it('goes to the same friend once, from a coffee or from a cup', () => {
    homeCup();
    const id = (n: number) => String(n).repeat(32);
    add({ id: id(1) });
    expect(() => add({ id: id(2) })).toThrow(/UNIQUE/);
    add({ id: id(3), to_person: 3 });
    add({ id: id(4), coffee_id: null, cup_id: 1 });
    expect(() => add({ id: id(5), coffee_id: null, cup_id: 1 })).toThrow(/UNIQUE/);
    // Two whose coffees are gone are not the same coffee.
    add({ id: id(6), coffee_id: null });
    add({ id: id(7), coffee_id: null });
  });

  it('has a reply only with a rating, once it has arrived, and is put away only after one', () => {
    for (const bad of [
      { arrived_at: AT, replied_at: AT },
      { arrived_at: AT, reply_rating: 17 },
      { arrived_at: AT, replied_at: AT, reply_rating: 21 },
      { arrived_at: AT, reply_line: 'Lovely' },
      { replied_at: AT, reply_rating: 17 },
      { put_away_at: AT },
    ]) {
      expect(() => add(bad), JSON.stringify(bad)).toThrow(/CHECK/);
    }
    add({ arrived_at: AT, replied_at: AT, reply_rating: 17, reply_line: 'Lovely', put_away_at: AT });
  });

  it('stays when its coffee is deleted', () => {
    add({});
    run('delete from coffees where id = 1');
    expect(sqlite.prepare('select coffee_id, to_name from sent_coffees').get()).toEqual({
      coffee_id: null,
      to_name: 'Sam',
    });
  });
});

describe('a coffee from a friend', () => {
  const add = adder('received_coffees', {
    ...{ id: ID, from_person: 1, from_name: 'David', parcel: '{}', received_at: AT },
  });
  const yes = { opened_at: AT, answer: 'want', answered_at: AT };

  it('has a proper id, a name and a parcel that can be opened', () => {
    for (const bad of [{ id: 'G'.repeat(32) }, { from_person: 0 }, { from_name: '' }, { parcel: '{' }]) {
      expect(() => add(bad), JSON.stringify(bad)).toThrow(/CHECK/);
    }
    add({});
    expect(() => add({})).toThrow(/UNIQUE/);
  });

  it('is answered yes or no, once opened, and only a yes leads anywhere', () => {
    for (const bad of [
      { ...yes, answer: 'maybe' },
      { ...yes, answered_at: null },
      { ...yes, opened_at: null },
      { coffee_id: 1 },
      { place_id: 1 },
      { ...yes, answer: 'pass', coffee_id: 1 },
      { ...yes, answer: 'pass', place_id: 1 },
    ]) {
      expect(() => add(bad), JSON.stringify(bad)).toThrow(/CHECK/);
    }
    add({ ...yes, coffee_id: 1, place_id: 1 });
  });

  it('is replied to with a rating, only after a yes', () => {
    const reply = { replied_at: AT, reply_rating: 17 };
    for (const bad of [
      { ...yes, replied_at: AT },
      { ...yes, reply_rating: 17 },
      { ...yes, ...reply, reply_rating: 1 },
      { ...yes, ...reply, reply_line: ' ' },
      { ...yes, ...reply, reply_line: 'x'.repeat(241) },
      { ...yes, reply_line: 'Lovely' },
      { ...yes, reply_arrived_at: AT },
      { ...yes, answer: 'pass', ...reply },
    ]) {
      expect(() => add(bad), JSON.stringify(bad)).toThrow(/CHECK/);
    }
    add({ ...yes, ...reply, reply_line: 'Lovely', reply_arrived_at: AT });
  });
});

describe('system', () => {
  it('stores only an argon2id hash and only hashed session tokens', () => {
    expect(() => run("insert into credentials (id, password_hash) values (1, 'plaintext')")).toThrow(/CHECK/);
    expect(() =>
      run("insert into sessions (token_hash, expires_at) values ('not-a-hash', '2027-01-01T00:00:00.000Z')"),
    ).toThrow(/CHECK/);
  });

  it('has one settings row only', () => {
    expect(() => run('insert into settings (id) values (2)')).toThrow(/CHECK/);
  });

  it('gives a photo exactly one owner', () => {
    const sha = 'a'.repeat(64);
    expect(() =>
      run(
        `insert into photos (coffee_id, cup_id, sha256, width, height, bytes) values (1, null, '${sha}', 10, 10, 10)`,
      ),
    ).not.toThrow();
    expect(() =>
      run(
        `insert into photos (coffee_id, place_id, sha256, width, height, bytes) values (1, 1, '${sha}', 10, 10, 10)`,
      ),
    ).toThrow(/CHECK/);
    expect(() =>
      run(`insert into photos (sha256, width, height, bytes) values ('${sha}', 10, 10, 10)`),
    ).toThrow(/CHECK/);
  });
});
