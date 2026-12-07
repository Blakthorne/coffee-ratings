import { describe, expect, it } from 'vitest';
import { PASSWORD, testApp } from '../support/app.ts';

describe('signing in', () => {
  it('sends a signed-out visitor to sign in, remembering where they were going', async () => {
    const { request } = await testApp({ signedIn: false });
    const res = await request('/coffees?q=kenya');
    expect(res.status).toBe(303);
    expect(res.headers.get('Location')).toBe('/sign-in?next=%2Fcoffees%3Fq%3Dkenya');
  });

  it('signs in with the right password and lands where they were going', async () => {
    const { post } = await testApp({ signedIn: false });
    const res = await post('/sign-in', { password: PASSWORD, next: '/coffees' });
    expect(res.status).toBe(303);
    expect(res.headers.get('Location')).toBe('/coffees');
    const cookie = res.headers.get('Set-Cookie') ?? '';
    expect(cookie).toMatch(/dialed_session=/);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
  });

  it('answers htmx with a redirect header instead of a 303', async () => {
    const { post } = await testApp({ signedIn: false });
    const res = await post('/sign-in', { password: PASSWORD, next: '/' }, { 'HX-Request': 'true' });
    expect(res.status).toBe(200);
    expect(res.headers.get('HX-Redirect')).toBe('/');
  });

  it('never follows sign-in to another site', async () => {
    const { post } = await testApp({ signedIn: false });
    const res = await post('/sign-in', { password: PASSWORD, next: '//evil.example/' });
    expect(res.headers.get('Location')).toBe('/');
  });

  it('keeps the form and says so kindly when the password is wrong', async () => {
    const { post } = await testApp({ signedIn: false });
    const res = await post('/sign-in', { password: 'nope', next: '/coffees' });
    expect(res.status).toBe(422);
    const html = await res.text();
    expect(html).toContain('That password didn&#39;t match. Give it another try.');
    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain('value="/coffees"');
  });

  it('slows down repeated guessing', async () => {
    const { post } = await testApp({ signedIn: false });
    for (let i = 0; i < 4; i += 1) await post('/sign-in', { password: 'nope' });
    const res = await post('/sign-in', { password: PASSWORD });
    expect(res.status).toBe(422);
    expect(await res.text()).toContain('Too many tries in a row');
  });

  it('learns the time zone on the first sign-in', async () => {
    const { post, db } = await testApp({ signedIn: false });
    await db.updateTable('settings').set({ timeZone: 'UTC' }).execute();
    await post('/sign-in', { password: PASSWORD, tz: 'Europe/Lisbon' });
    const s = await db.selectFrom('settings').select('timeZone').executeTakeFirstOrThrow();
    expect(s.timeZone).toBe('Europe/Lisbon');
  });

  it('signs out', async () => {
    const { post, db } = await testApp();
    const res = await post('/sign-out', {});
    expect(res.headers.get('Location')).toBe('/sign-in');
    expect(await db.selectFrom('sessions').selectAll().execute()).toHaveLength(0);
  });
});

describe('forms from other sites', () => {
  it('refuses every non-GET route when the origin is foreign', async () => {
    const { app, request } = await testApp();
    const routes = app.routes.filter((r) => r.method !== 'GET' && r.method !== 'ALL');
    expect(routes.length).toBeGreaterThan(0);
    for (const r of routes) {
      const path = r.path.replace(/:(\w+)/g, '1');
      const res = await request(path, { method: r.method, headers: { Origin: 'https://evil.example' } });
      expect(res.status, `${r.method} ${r.path}`).toBe(403);
    }
  });

  it('refuses a post with no origin at all', async () => {
    const { app } = await testApp();
    const res = await app.request('/sign-out', { method: 'POST' });
    expect(res.status).toBe(403);
  });
});

describe('the basics', () => {
  it('answers /health without signing in', async () => {
    const { request } = await testApp({ signedIn: false });
    const res = await request('/health');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: 'ok' });
  });

  it('shows the first-run steps on an empty home', async () => {
    const { request } = await testApp();
    const html = await (await request('/')).text();
    expect(html).toContain('Welcome in. Three small steps');
    expect(html).toContain('class="kx-tabbar"');
  });

  it('shows a friendly page for an address that is not there', async () => {
    const { request } = await testApp();
    const res = await request('/nowhere');
    expect(res.status).toBe(404);
    expect(await res.text()).toContain('This page has wandered off');
  });

  it('serves the design files with a cache-busting version', async () => {
    const { request } = await testApp({ signedIn: false });
    const html = await (await request('/sign-in')).text();
    const href = /href="(\/assets\/components\.css\?v=[0-9a-f]+)"/.exec(html)?.[1];
    expect(href).toBeTruthy();
    const res = await request(href ?? '');
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toContain('immutable');
  });
});
