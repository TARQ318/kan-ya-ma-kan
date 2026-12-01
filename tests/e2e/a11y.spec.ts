import AxeBuilder from '@axe-core/playwright';
import { test, expect } from './fixtures';

// Every public page: no serious or critical WCAG 2 A/AA violations (spec §7, plan Task 10).
// The playwright projects run this at 1280 px (desktop) and 375 px (mobile). The intro is
// already marked seen by the default storageState.
const PAGES = [
  '/',
  '/sections',
  '/sections/seerah',
  '/books/muqaddimat-ibn-khaldun',
  `/search?q=${encodeURIComponent('ابن')}`,
  '/search',
  '/auth/sign-in',
  '/auth/sign-up',
  '/read/e2e-reader-book/1',
  '/read/e2e-reader-book/12',
  '/about',
  '/contact',
  '/privacy',
  '/terms',
];

for (const path of PAGES) {
  test(`${decodeURIComponent(path)} has no serious accessibility problems`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    // Let entrance animations finish, so contrast is measured on the final colours.
    await page.waitForTimeout(900);

    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    const serious = violations
      .filter((v) => v.impact === 'serious' || v.impact === 'critical')
      .map((v) => `${v.id} (${v.impact}): ${v.help}\n  ${v.nodes.map((n) => n.target.join(' ')).join('\n  ')}`);
    expect(serious, serious.join('\n')).toEqual([]);
  });
}
