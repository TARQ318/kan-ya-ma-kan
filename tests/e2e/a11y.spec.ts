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

async function seriousProblems(page: import('@playwright/test').Page): Promise<string[]> {
  await page.waitForTimeout(900);
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  return violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map((v) => `${v.id} (${v.impact}): ${v.help}\n  ${v.nodes.map((n) => n.target.join(' ')).join('\n  ')}`);
}

async function signIn(page: import('@playwright/test').Page, a: { email: string; password: string }) {
  await page.goto('/auth/sign-in');
  await page.getByLabel('الإيميل').fill(a.email);
  await page.getByLabel('كلمة المرور', { exact: true }).fill(a.password);
  await page.getByRole('button', { name: 'سجّل دخولك' }).click();
  await expect(page).toHaveURL(/\/my$/);
}

test('the reader in night mode, with the sign-up invitation open, has no serious problems', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('kymk:reader-prefs', JSON.stringify({ theme: 'night', size: 'l' }));
    localStorage.setItem('kymk:progress', JSON.stringify({ v: 1, books: {}, days: {}, readTotal: 10 }));
  });
  await page.goto('/read/e2e-reader-book/5');
  await expect(page.locator('html')).toHaveAttribute('data-reader-theme', 'night');
  await expect(page.getByRole('dialog', { name: 'سجّل عشان تحفظ مكانك وسلسلتك' })).toBeVisible();
  const serious = await seriousProblems(page);
  expect(serious, serious.join('\n')).toEqual([]);
});

test('the homepage reading cards have no serious problems', async ({ page }) => {
  await page.goto('/read/e2e-reader-book/3');
  await expect.poll(() => page.evaluate(() => localStorage.getItem('kymk:progress'))).toContain('"page":3');
  await page.goto('/');
  await expect(page.getByRole('region', { name: 'كمّل من حيث وقفت' })).toBeVisible();
  const serious = await seriousProblems(page);
  expect(serious, serious.join('\n')).toEqual([]);
});

test('«مكتبتي» and the shelf buttons, signed in, have no serious problems', async ({ page, baseURL, createVerifiedAccount }) => {
  test.slow();
  await signIn(page, await createVerifiedAccount());
  await page.request.post('/api/reading/progress', { headers: { origin: baseURL! }, data: { slug: 'e2e-reader-book', page: 4, counted: 2 } });
  await page.goto('/my');
  await expect(page.getByRole('region', { name: 'كمّل من حيث وقفت' })).toBeVisible();
  let serious = await seriousProblems(page);
  expect(serious, serious.join('\n')).toEqual([]);

  await page.goto('/books/e2e-reader-book');
  await expect(page.getByRole('button', { name: 'المفضلة' })).toBeEnabled();
  serious = await seriousProblems(page);
  expect(serious, serious.join('\n')).toEqual([]);
});

test('«الإعدادات» and the delete dialog, signed in, have no serious problems', async ({ page, createVerifiedAccount }) => {
  test.slow();
  await signIn(page, await createVerifiedAccount());
  await page.goto('/my/settings');
  await expect(page.getByRole('region', { name: 'معلوماتي' })).toBeVisible();
  let serious = await seriousProblems(page);
  expect(serious, serious.join('\n')).toEqual([]);

  await page.getByRole('button', { name: 'احذف حسابي' }).click();
  await expect(page.getByRole('dialog', { name: 'متأكد تبي تحذف حسابك؟' })).toBeVisible();
  serious = await seriousProblems(page);
  expect(serious, serious.join('\n')).toEqual([]);
});
