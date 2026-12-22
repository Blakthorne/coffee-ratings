import { describe, expect, it } from 'vitest';
import { testApp, testSignIn } from '../support/app.ts';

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
    const [signIn, diary] = [await testSignIn(), await testApp()];
    const pages = [signIn.request('/sign-in'), signIn.request('/health'), diary.request('/coffees')];
    for (const res of await Promise.all(pages)) {
      const path = res.url;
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
    const plain = await testSignIn();
    expect((await plain.request('/sign-in')).headers.get('Strict-Transport-Security')).toBeNull();
    const secure = await testSignIn({ origin: 'https://coffee.example.com' });
    expect((await secure.request('/sign-in')).headers.get('Strict-Transport-Security')).toContain('max-age');
  });
});

describe('export', () => {
  it('downloads everything as JSON, and nothing about signing in', async () => {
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

describe('fixes from the security review', () => {
  it('keeps spreadsheet formulas from running in the CSV', async () => {
    const { request, sqlite } = await withData();
    sqlite.exec(`update cups set notes = '=HYPERLINK("http://evil.example")'`);
    const text = await (await request('/settings/export.csv')).text();
    expect(text).toContain(`"'=HYPERLINK(""http://evil.example"")"`);
  });

  it('refuses an oversized form body', async () => {
    const { request } = await testSignIn();
    const res = await request('/sign-in', {
      method: 'POST',
      body: `email=${'x'.repeat(2 * 1024 * 1024)}`,
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    });
    expect(res.status).toBe(413);
  });
});
