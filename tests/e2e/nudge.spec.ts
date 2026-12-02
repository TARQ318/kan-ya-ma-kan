import type { Page } from '@playwright/test';
import { test, expect } from './fixtures';
import { READER_BOOK } from './helpers/reader-book';

const read = (n: number) => `/read/${READER_BOOK.slug}/${n}`;
const HEADING = 'سجّل عشان تحفظ مكانك وسلسلتك';
/** The reader has started timing once it has saved its place. */
const opened = (page: Page, n: number) =>
  expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('kymk:progress') ?? '{}').books)).toMatchObject({ [READER_BOOK.slug]: { page: n } });
const nudge = (page: Page) => page.getByRole('dialog', { name: HEADING });

/** A guest who has already read `total` pages in this browser (set once, not on every load). */
async function alreadyRead(page: Page, total: number) {
  await page.addInitScript((readTotal) => {
    if (localStorage.getItem('kymk:progress')) return;
    localStorage.setItem('kymk:progress', JSON.stringify({ v: 1, books: {}, days: {}, readTotal }));
  }, total);
}

test('the 10th read page brings the invitation, and «لاحقًا» keeps it away', async ({ page }) => {
  await alreadyRead(page, 9);
  await page.clock.install();
  await page.goto(read(3));
  await opened(page, 3);
  await expect(nudge(page)).toHaveCount(0);

  await page.clock.runFor(15_000);
  await expect(nudge(page)).toBeVisible();
  await expect(nudge(page).getByRole('link', { name: 'أنشئ حسابك' })).toHaveAttribute(
    'href',
    `/auth/sign-up?next=${encodeURIComponent(read(3))}`,
  );

  await nudge(page).getByRole('button', { name: 'لاحقًا' }).click();
  await expect(nudge(page)).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('article')).toBeVisible();
  await page.clock.runFor(15_000);
  await expect(nudge(page)).toHaveCount(0);
});

test('Escape closes the invitation, and reading goes on', async ({ page }) => {
  await alreadyRead(page, 10);
  await page.goto(read(5));
  await expect(nudge(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(nudge(page)).toHaveCount(0);
  await page.keyboard.press('ArrowLeft');
  await expect(page).toHaveURL(new RegExp(`${read(6)}$`));
});

test('the invitation does not block the page: «التالية» still works while it shows', async ({ page }) => {
  await alreadyRead(page, 12);
  await page.goto(read(1));
  await expect(nudge(page)).toBeVisible();
  await page.getByRole('link', { name: 'التالية' }).click();
  await expect(page).toHaveURL(new RegExp(`${read(2)}$`));
});

test('a signed-in reader never sees it', async ({ page, createVerifiedAccount }) => {
  const a = await createVerifiedAccount();
  await page.goto('/auth/sign-in');
  await page.getByLabel('الإيميل').fill(a.email);
  await page.getByLabel('كلمة المرور', { exact: true }).fill(a.password);
  await page.getByRole('button', { name: 'سجّل دخولك' }).click();
  await expect(page).toHaveURL(/\/my$/);

  await alreadyRead(page, 20);
  await page.goto(read(2));
  await expect(page.getByRole('article')).toContainText('الصفحة 2،');
  await page.waitForTimeout(500);
  await expect(nudge(page)).toHaveCount(0);
});
