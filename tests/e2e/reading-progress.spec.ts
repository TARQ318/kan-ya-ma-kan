import type { Page } from '@playwright/test';
import { test, expect } from './fixtures';
import { READER_BOOK } from './helpers/reader-book';

const read = (n: number | string) => `/read/${READER_BOOK.slug}/${n}`;
const local = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('kymk:progress') ?? 'null') as { readTotal: number; books: Record<string, { page: number }> } | null);

test('a page counts after 15 seconds; quick flips count nothing; /read/<slug> resumes at the last page seen', async ({ page }) => {
  await page.clock.install();
  await page.goto(read(1));
  await expect(page.getByRole('article')).toContainText('الصفحة 1،');
  // The reader has started timing once it has saved its place.
  await expect.poll(async () => (await local(page))?.books[READER_BOOK.slug]?.page).toBe(1);

  await page.clock.runFor(14_000);
  expect((await local(page))?.readTotal ?? 0).toBe(0);
  await page.clock.runFor(1_000);
  await expect.poll(async () => (await local(page))?.readTotal).toBe(1);

  for (const n of [2, 3, 4]) {
    await page.getByRole('link', { name: 'التالية' }).click();
    await expect(page).toHaveURL(new RegExp(`${read(n)}$`));
    await expect(page.getByRole('article')).toContainText(`الصفحة ${n}،`);
    await page.clock.runFor(3_000);
  }
  expect((await local(page))?.readTotal).toBe(1);
  expect((await local(page))?.books[READER_BOOK.slug].page).toBe(4);

  // Leave the book, come back later.
  await page.goto('/');
  await page.goto(`/read/${READER_BOOK.slug}`);
  await expect(page).toHaveURL(new RegExp(`${read(4)}$`));
  await expect(page.getByRole('article')).toContainText('الصفحة 4،');
});

test('the place is saved the moment a page opens, with no waiting', async ({ page }) => {
  await page.goto(read(7));
  await expect.poll(async () => (await local(page))?.books[READER_BOOK.slug]?.page).toBe(7);
  await page.goto(`/read/${READER_BOOK.slug}`);
  await expect(page).toHaveURL(new RegExp(`${read(7)}$`));
});

test('broken saved progress never breaks the reader (Review Focus 4)', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('kymk:progress', '{bad json'));
  await page.goto(`/read/${READER_BOOK.slug}`);
  await expect(page).toHaveURL(new RegExp(`${read(1)}$`));
  await expect(page.getByRole('article')).toContainText('الصفحة 1،');
});

test('a saved page past the end of a shorter book opens the last page', async ({ page }) => {
  await page.addInitScript((slug) => {
    localStorage.setItem(
      'kymk:progress',
      JSON.stringify({ v: 1, books: { [slug]: { page: 400, pageCount: 400, at: new Date().toISOString() } }, days: {}, readTotal: 0 }),
    );
  }, READER_BOOK.slug);
  await page.goto(`/read/${READER_BOOK.slug}`);
  await expect(page).toHaveURL(new RegExp(`${read(READER_BOOK.pageCount)}$`));
});
