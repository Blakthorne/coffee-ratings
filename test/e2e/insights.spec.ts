import { expect, test } from '@playwright/test';
import { checkPage, signIn } from './support.ts';

// Insights shows the blank label or the bars, depending on how many cups the shared test
// database holds by now; either way the page is clean and fits the phone. The grouping
// rules are covered by the handler tests.
test('insights is clean at phone width', async ({ page }) => {
  await signIn(page, '/insights');
  await expect(page.getByRole('heading', { level: 1, name: 'Insights' })).toBeVisible();
  await expect(
    page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Insights' }),
  ).toHaveAttribute('aria-current', 'page');
  await checkPage(page);
});
