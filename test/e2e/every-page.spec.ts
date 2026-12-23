import { expect, type Page, test } from '@playwright/test';
import sharp from 'sharp';
import { checkPage, signIn, signInWithCode } from './support.ts';

// The accessibility pass: put one of everything in the diary, follow every link the app
// offers from Home, and check each kind of page once (axe, and nothing wider than the
// phone). It brings its own data, so it needs no other spec to have run.
test.describe.configure({ timeout: 120_000 });

/** Pages that must be among those found, so a lost link cannot quietly shrink the pass. */
const EXPECTED = `/ /bags/:id /bags/:id/edit /bags/:id/verdict /coffees /coffees/:id
  /coffees/:id/bags/new /coffees/:id/edit /coffees/:id/send /coffees/new /cups/:id /cups/:id/edit
  /cups/:id/send /cups/new /gear
  /gear/brewers/:id/edit /gear/brewers/new /gear/grinders/:id/edit /gear/grinders/new /insights /log
  /places /places/:id /places/:id/edit /places/new /recipes /recipes/:id/edit /recipes/new
  /roasters/:id/edit /settings /settings/name /settings/passkeys /settings/password /settings/people /settings/people/:id /settings/people/new
  /settings/sessions /settings/units`.split(/\s+/);

const pattern = (path: string) => path.replace(/\/\d+/g, '/:id').replace(/\?.*$/, '');

async function fillDiary(page: Page, friend: Page) {
  const origin = new URL(page.url()).origin;
  const post = async (path: string, form: Record<string, string>) => {
    const res = await page.request.post(path, { form, headers: { Origin: origin }, maxRedirects: 0 });
    expect(res.status(), `${path}: ${(await res.text()).slice(0, 300)}`).toBe(303);
    return res.headers().location ?? '';
  };
  const photo = await sharp({ create: { width: 800, height: 600, channels: 3, background: '#884422' } })
    .jpeg()
    .toBuffer();
  const sent = await page.request.post('/photos', {
    multipart: { photo: { name: 'bag.jpg', mimeType: 'image/jpeg', buffer: photo } },
    headers: { Origin: origin },
  });
  const { sha } = (await sent.json()) as { sha: string };
  await post('/gear/brewers', { name: 'V60', family: 'pour_over', is_active: '1' });
  await post('/gear/grinders', { name: 'Ode', grind_kind: 'number', step: '0.5', is_active: '1' });
  const bean = { roaster: 'North Lantern', country: 'KE', process: 'washed', notes: 'peach, rose' };
  await post('/coffees', { ...bean, name: 'Kiamabara', opened: '1', photo: sha });
  const cup = { bag: '1', brewer: '1', drank_on: '2026-12-01', dose: '18.0', water: '290', time: '2:45' };
  for (const rating of ['7', '8', '9']) await post('/cups', { ...cup, rating, notes: 'Juicy' });
  await post('/cups/cafe', {
    new_place: 'Corner Counter',
    drink: 'cortado',
    drank_on: '2026-12-02',
    rating: '8',
  });
  await post('/settings/people/new', { email: 'every-page@example.com' });
  // Someone to send a coffee to, and a name to send it by, or the send pages are not there.
  await signInWithCode(friend, 'every-page@example.com');
  await post('/settings/name', { name: 'David' });
  await post('/coffees/1/send', { to: '2', note: 'Try this one.' });
  await post('/recipes?family=pour_over', { name: 'Hoffmann 1-cup', brewer: '1', dose: '15.0' });
}

/** Pages that look different at the same kind of address: a home cup, a café cup, each form. */
const VARIANTS = ['/cups/1', '/cups/4', '/cups/4/edit', '/cups/new?bag=1', '/cups/new?at=cafe'];

/** One address of each kind of page, by following links from Home, and the variants. */
async function findPages(page: Page): Promise<string[]> {
  const found = new Map([['/', '/'], ...VARIANTS.map((v): [string, string] => [v, v])]);
  for (const path of found.values()) {
    const res = await page.request.get(path);
    expect(res.status(), path).toBeLessThan(400);
    for (const [, link] of (await res.text()).matchAll(/<a (?![^>]*\bdownload\b)[^>]*href="(\/[^"]*)"/g)) {
      const href = (link ?? '').replaceAll('&amp;', '&');
      if (/^\/(photos|assets)\/|done=/.test(href) || found.has(pattern(href))) continue;
      found.set(pattern(href), href);
    }
  }
  return [...found.values()];
}

test('every page is accessible and fits the phone', async ({ page, context, browser }) => {
  await signIn(page, '/');
  await fillDiary(page, await (await browser.newContext()).newPage());
  const pages = await findPages(page);
  const found = pages.map((p) => pattern(p));
  expect(
    EXPECTED.filter((p) => !found.includes(p)),
    'pages nothing links to any more',
  ).toEqual([]);
  // A few tabs side by side: nothing here changes anything, so they cannot disturb each other.
  const queue = [...pages];
  const visit = async (tab: Page) => {
    for (let path = queue.shift(); path; path = queue.shift()) {
      await tab.goto(path);
      await test.step(path, () => checkPage(tab));
    }
  };
  await Promise.all([page, ...(await Promise.all([1, 2, 3].map(() => context.newPage())))].map(visit));
});
