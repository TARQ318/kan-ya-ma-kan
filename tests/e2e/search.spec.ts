import type { Page } from '@playwright/test';
import { test, expect } from './fixtures';
import { DRAFT_BOOK } from './helpers/draft-book';

const results = (page: Page) => page.getByRole('region', { name: 'نتائج البحث' });
const searchbox = (page: Page) => page.getByRole('main').getByRole('searchbox', { name: 'ابحث في المكتبة' });

test('from the header, searching «الجاحظ» lists his books', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  await page.getByRole('navigation', { name: 'القائمة الرئيسية' }).getByRole('link', { name: 'البحث' }).click();
  await expect(page).toHaveURL(/\/search$/);
  await expect(page).toHaveTitle('البحث · كان يا ما كان');
  await searchbox(page).fill('الجاحظ');
  await searchbox(page).press('Enter');
  await expect(page).toHaveURL(/\/search\?q=/);
  await expect(results(page).getByRole('img', { name: 'غلاف كتاب البخلاء' })).toBeVisible();
  await expect(searchbox(page)).toHaveValue('الجاحظ');
});

test('spelling variants meet: «مقدمه ابن خلدون» finds «مقدمة ابن خلدون» first (Review Focus 1)', async ({ page }) => {
  await page.goto(`/search?q=${encodeURIComponent('مقدمه ابن خلدون')}`);
  await expect(results(page).getByRole('img').first()).toHaveAccessibleName('غلاف كتاب مقدمة ابن خلدون');
});

test('an empty search asks for a book or author (Review Focus 2)', async ({ page }) => {
  await page.goto('/search');
  await searchbox(page).press('Enter');
  await expect(page.getByText('اكتب اسم كتاب أو مؤلف')).toBeVisible();
  await expect(results(page)).toHaveCount(0);
});

test('whitespace or one letter asks for at least two letters (Review Focus 2)', async ({ page }) => {
  for (const q of ['ا', '   ']) {
    const res = await page.goto(`/search?q=${encodeURIComponent(q)}`);
    expect(res?.status()).toBe(200);
    await expect(page.getByText(/اكتب اسم كتاب أو مؤلف|اكتب حرفين على الأقل/)).toBeVisible();
  }
});

test('no results suggests another word and the sections', async ({ page }) => {
  await page.goto(`/search?q=${encodeURIComponent('ظظظظظ')}`); // no book is near this, even with typos
  await expect(page.getByText('ما لقينا شي، جرّب كلمة ثانية')).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'أقسام المكتبة' }).getByRole('link')).toHaveCount(8);
});

test('a draft book never shows in search (Review Focus 3)', async ({ page }) => {
  await page.goto(`/search?q=${encodeURIComponent(DRAFT_BOOK.title)}`);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByRole('img', { name: `غلاف كتاب ${DRAFT_BOOK.title}` })).toHaveCount(0);
});

test('a very long query is handled calmly', async ({ page }) => {
  const res = await page.goto(`/search?q=${encodeURIComponent('ابن '.repeat(150))}`);
  expect(res?.status()).toBe(200);
  await expect(page.getByRole('heading', { level: 1, name: 'البحث' })).toBeVisible();
});

test('search result pages are not indexed', async ({ page }) => {
  await page.goto(`/search?q=${encodeURIComponent('الجاحظ')}`);
  await expect(page.locator('meta[name="robots"][content*="noindex"]').first()).toBeAttached();
});
