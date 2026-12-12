import { describe, expect, it } from 'vitest';
import { testApp } from '../support/app.ts';

async function withData() {
  const t = await testApp();
  t.sqlite.exec(`
    insert into roasters (id, name) values (1, 'North Lantern');
    insert into coffees (id, roaster_id, name) values (1, 1, 'Hambela, "Natural"');
    insert into bags (id, coffee_id) values (1, 1);
    insert into brewers (id, name, family) values (1, 'V60', 'pour_over');
    insert into cups (kind, drank_on, drank_time, coffee_id, bag_id, brewer_id, family, dose_dg, water_dg, time_s, temp_dc, rating, notes)
      values ('home', '2026-12-06', '07:30', 1, 1, 1, 'pour_over', 180, 2900, 165, 939, 17, 'Jammy, bright');
    insert into cup_flavors (cup_id, flavor_id) select 1, id from flavors where name in ('blueberry', 'cocoa');`);
  return t;
}

describe('security headers', () => {
  it('sends a strict content security policy and friends on every response', async () => {
    const { request } = await testApp({ signedIn: false });
    for (const path of ['/sign-in', '/health', '/manifest.webmanifest']) {
      const res = await request(path);
      const csp = res.headers.get('Content-Security-Policy') ?? '';
      expect(csp, path).toContain("script-src 'self'");
      expect(csp).toContain("frame-ancestors 'none'");
      expect(csp).not.toContain('unsafe-eval');
      expect(csp).toContain("img-src 'self' data: blob:");
      expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
      expect(res.headers.get('Referrer-Policy')).toBe('same-origin');
    }
  });

  it('lets the browser keep a page for Back, but never reuse one without asking', async () => {
    const { request } = await testApp();
    for (const path of ['/', '/coffees', '/coffees/new']) {
      // no-cache: ask the server every time. Not no-store, which would stop the browser
      // from keeping the page it just left, so Back could not show it at once.
      expect((await request(path)).headers.get('Cache-Control'), path).toBe('private, no-cache');
    }
  });

  it('adds HSTS only on https', async () => {
    const plain = await testApp({ signedIn: false });
    expect((await plain.request('/sign-in')).headers.get('Strict-Transport-Security')).toBeNull();
    const secure = await testApp({ signedIn: false, env: { PUBLIC_ORIGIN: 'https://coffee.example.com' } });
    expect((await secure.request('/sign-in')).headers.get('Strict-Transport-Security')).toContain('max-age');
  });
});

describe('export', () => {
  it('downloads everything as JSON, without the password or sessions', async () => {
    const { request } = await withData();
    const res = await request('/settings/export.json');
    expect(res.headers.get('Content-Disposition')).toMatch(
      /attachment; filename="dialed-\d{8}T\d{6}Z\.json"/,
    );
    const json = (await res.json()) as { tables: Record<string, unknown[]>; units: Record<string, string> };
    expect(json.tables.cups).toHaveLength(1);
    expect(json.tables.coffees).toHaveLength(1);
    expect(json.tables).not.toHaveProperty('credentials');
    expect(json.tables).not.toHaveProperty('sessions');
    expect(json.units.rating).toContain('half-points');
  });

  it('downloads the cups as a spreadsheet in everyday units', async () => {
    const { request } = await withData();
    const res = await request('/settings/export.csv');
    const text = await res.text();
    const [head, row] = text.split('\r\n');
    expect(head).toContain('date,time,kind,coffee');
    expect(head).toContain('temperature (°F)');
    expect(row).toContain('2026-12-06,07:30,home,"Hambela, ""Natural""",North Lantern');
    expect(row).toContain(',18.0,290.0,,2:45,201,');
    expect(row).toContain(',8.5,');
    expect(row).toContain('blueberry; cocoa');
    expect(row).toContain('"Jammy, bright"');
  });
});

describe('signed-in devices', () => {
  it('lists devices and signs out the others', async () => {
    const { request, post, db } = await testApp();
    await db
      .insertInto('sessions')
      .values([
        {
          tokenHash: 'a'.repeat(64),
          label: 'Safari on iPhone',
          expiresAt: '2027-12-01T00:00:00.000Z',
          lastSeenAt: '2026-12-05T14:00:00.000Z',
        },
        {
          tokenHash: 'b'.repeat(64),
          label: 'Chrome on Android',
          expiresAt: '2027-12-01T00:00:00.000Z',
          lastSeenAt: '2026-12-01T14:00:00.000Z',
        },
      ])
      .execute();
    const page = (await (await request('/settings/sessions')).text()).replace(/&#39;/g, "'");
    expect(page).toContain('Safari on iPhone');
    expect(page).toContain('Last used yesterday at 9:00 AM');
    expect(page).toContain('This device');
    await post('/settings/sessions/sign-out', { session: 'a'.repeat(64) });
    expect(await db.selectFrom('sessions').select('tokenHash').execute()).toHaveLength(2);
    const res = await post('/settings/sessions/sign-out', { session: 'others' });
    expect(res.headers.get('Location')).toBe('/settings/sessions?done=signed-out-others');
    expect(await db.selectFrom('sessions').select('tokenHash').execute()).toHaveLength(1);
  });
});

describe('fixes from the security review', () => {
  it('never follows sign-in off the site, even with a tab or a backslash', async () => {
    const { post } = await testApp({ signedIn: false });
    for (const next of ['/\t/evil.example', '/\\evil.example', '//evil.example', '/\n/evil.example']) {
      const res = await post('/sign-in', { password: 'correct horse battery', next });
      expect(res.headers.get('Location'), JSON.stringify(next)).toBe('/');
    }
  });

  it('counts a burst of parallel guesses before checking any of them', async () => {
    const { post } = await testApp({ signedIn: false });
    const burst = await Promise.all(Array.from({ length: 10 }, () => post('/sign-in', { password: 'nope' })));
    const slowed = await Promise.all(burst.map(async (r) => (await r.text()).includes('Too many tries')));
    expect(slowed.filter(Boolean).length).toBeGreaterThanOrEqual(6);
    const right = await post('/sign-in', { password: 'correct horse battery' });
    expect(right.status).toBe(422);
  });

  it('throttles guesses at the current password too', async () => {
    const { post } = await testApp();
    for (let i = 0; i < 4; i += 1)
      await post('/settings/password', {
        current: 'nope',
        password: 'a long new password',
        again: 'a long new password',
      });
    const res = await post('/settings/password', {
      current: 'correct horse battery',
      password: 'a long new password',
      again: 'a long new password',
    });
    expect(res.status).toBe(422);
    expect(await res.text()).toContain('Too many tries');
  });

  it('keeps spreadsheet formulas from running in the CSV', async () => {
    const { request, sqlite } = await withData();
    sqlite.exec(`update cups set notes = '=HYPERLINK("http://evil.example")'`);
    const text = await (await request('/settings/export.csv')).text();
    expect(text).toContain(`"'=HYPERLINK(""http://evil.example"")"`);
  });

  it('refuses an oversized form body', async () => {
    const { request } = await testApp({ signedIn: false });
    const res = await request('/sign-in', {
      method: 'POST',
      body: `password=${'x'.repeat(2 * 1024 * 1024)}`,
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    });
    expect(res.status).toBe(413);
  });
});
