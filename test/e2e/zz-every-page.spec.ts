import { expect, test } from '@playwright/test';
import { checkPage, signIn } from './support.ts';

// The accessibility pass: after the other specs have filled the database, follow every
// link the app offers from Home and check each kind of page once (axe, and nothing
// wider than the phone). Named zz- so it runs last.
test('every page is accessible and fits the phone', async ({ page }) => {
  test.setTimeout(180_000);
  await signIn(page, '/');
  const seen = new Set<string>();
  const queue = ['/'];
  const pattern = (path: string) => path.replace(/\/\d+/g, '/:id').replace(/\?.*$/, '');
  const visited: string[] = [];
  while (queue.length > 0 && visited.length < 60) {
    const path = queue.shift() as string;
    if (seen.has(pattern(path))) continue;
    seen.add(pattern(path));
    const res = await page.goto(path);
    expect(res?.status(), path).toBeLessThan(400);
    await checkPage(page);
    visited.push(path);
    const links = await page.evaluate<string[]>(
      `[...document.querySelectorAll('a[href^="/"]:not([download])')].map((a) => a.getAttribute('href'))`,
    );
    for (const href of links) {
      if (!href || href.startsWith('/photos/') || href.startsWith('/assets/') || href.includes('done='))
        continue;
      if (!seen.has(pattern(href))) queue.push(href);
    }
  }
  expect(visited.length).toBeGreaterThan(15);
});
