import type { Page } from '@playwright/test';
import { test, expect } from './fixtures';
import { COMING_SOON_BOOK } from './helpers/coming-soon-book';
import { DRAFT_BOOK } from './helpers/draft-book';

const notFound = async (page: Page) => {
  await expect(page.getByRole('heading', { level: 1, name: 'هذي الصفحة مو موجودة' })).toBeVisible();
  await expect(page.locator('meta[name="robots"][content*="noindex"]').first()).toBeAttached();
};

test('a book page shows the cover, title, author with death years, section and description', async ({ page }) => {
  const res = await page.goto('/books/muqaddimat-ibn-khaldun');
  expect(res?.status()).toBe(200);
  await expect(page).toHaveTitle('مقدمة ابن خلدون · كان يا ما كان');
  await expect(page.getByRole('heading', { level: 1, name: 'مقدمة ابن خلدون' })).toBeVisible();
  await expect(page.getByRole('img', { name: 'غلاف كتاب مقدمة ابن خلدون' })).toBeVisible();

  const main = page.getByRole('main');
  await expect(main.getByText('ابن خلدون', { exact: true }).first()).toBeVisible();
  await expect(main.getByText('ت 808هـ / 1406م')).toBeVisible();
  await expect(main.getByRole('link', { name: 'العلم والفكر في الحضارة الإسلامية' }).first()).toHaveAttribute(
    'href',
    '/sections/science-thought',
  );
  await expect(main.getByText(/نظريته في العمران/)).toBeVisible();
});

test('the source and licence block is there', async ({ page }) => {
  await page.goto(`/books/${COMING_SOON_BOOK.slug}`);
  const block = page.getByRole('region', { name: 'المصدر والرخصة' });
  await expect(block).toBeVisible();
  await expect(block).toContainText('قريبًا');
});

test('«اقرأ الآن» is there but disabled, and says why, until the text arrives', async ({ page }) => {
  await page.goto(`/books/${COMING_SOON_BOOK.slug}`);
  const button = page.getByRole('button', { name: /اقرأ الآن/ });
  await expect(button).toHaveAttribute('aria-disabled', 'true');
  await expect(button).toContainText('قريبًا');
  await expect(button).toHaveAccessibleDescription('نجهّز نص هذا الكتاب، وتقدر تقرأه هنا كاملًا قريبًا.');
});

test('there is no PDF download anywhere (owner decision, 2026-12-01)', async ({ page }) => {
  for (const path of ['/', '/books/kalila-wa-dimna']) {
    await page.goto(path);
    await expect(page.getByText(/PDF|نزّل|تنزّل/)).toHaveCount(0);
  }
});

test('«كتب مشابهة» shows other books from the same section only', async ({ page }) => {
  // The travels section, whatever books it holds now.
  await page.goto('/sections/travels');
  await expect(page.getByRole('main').getByRole('img', { name: 'غلاف كتاب رحلة ابن جبير' })).toBeVisible();
  const inSection = await page.getByRole('main').getByRole('img', { name: /^غلاف كتاب / }).evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')));

  await page.goto('/books/rihlat-ibn-battuta');
  const related = page.getByRole('region', { name: 'كتب مشابهة' });
  const covers = related.getByRole('img', { name: /^غلاف كتاب / });
  await expect(related.getByRole('img', { name: 'غلاف كتاب رحلة ابن جبير' })).toBeVisible();
  const shown = await covers.evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')));
  expect(shown).not.toContain('غلاف كتاب رحلة ابن بطوطة');
  for (const name of shown) expect(inSection).toContain(name);
});

test('a book with no known author dates shows no empty «ت»', async ({ page }) => {
  await page.goto('/books/alf-layla-wa-layla');
  await expect(page.getByRole('heading', { level: 1, name: 'ألف ليلة وليلة' })).toBeVisible();
  await expect(page.getByRole('main').getByText(/^ت /)).toHaveCount(0);
});

test('the page describes the book to search engines (JSON-LD)', async ({ page }) => {
  await page.goto('/books/al-bukhala');
  const json = await page.locator('script[type="application/ld+json"]').textContent();
  const data = JSON.parse(json ?? '{}');
  expect(data).toMatchObject({ '@type': 'Book', name: 'البخلاء', author: { '@type': 'Person', name: 'الجاحظ' } });
});

test('a draft book is not found, even with its exact slug (Review Focus 3)', async ({ page }) => {
  await page.goto(`/books/${DRAFT_BOOK.slug}`);
  await notFound(page);
  await expect(page.getByText(DRAFT_BOOK.title)).toHaveCount(0);
});

test('an unknown book is not found', async ({ page }) => {
  await page.goto('/books/no-such-book');
  await notFound(page);
});
