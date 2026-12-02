import type { Page } from '@playwright/test';
import { test, expect } from './fixtures';
import { COMING_SOON_BOOK } from './helpers/coming-soon-book';
import { READER_BOOK } from './helpers/reader-book';

const read = (n: number | string) => `/read/${READER_BOOK.slug}/${n}`;
const sheet = (page: Page) => page.getByRole('article');
const notFound = (page: Page) => expect(page.getByRole('heading', { level: 1, name: 'هذي الصفحة مو موجودة' })).toBeVisible();

test('«اقرأ الآن» on the book page opens the reader at page 1', async ({ page }) => {
  await page.goto(`/books/${READER_BOOK.slug}`);
  await page.getByRole('link', { name: 'اقرأ الآن' }).click();
  await expect(page).toHaveURL(new RegExp(`${read(1)}$`));
});

test('a page reads like a book: title, chapter, text and page number, without the site chrome', async ({ page }) => {
  await page.goto(read(1));
  await expect(page).toHaveTitle(`${READER_BOOK.title} · صفحة 1 · كان يا ما كان`);
  await expect(page.getByRole('heading', { level: 1, name: READER_BOOK.title })).toBeVisible();
  await expect(sheet(page).getByText('الفصل الأول')).toBeVisible();
  await expect(sheet(page)).toContainText('الصفحة 1،');
  await expect(page.getByRole('progressbar', { name: 'صفحة 1 من 12' })).toBeVisible();
  // Nothing from the site around the page.
  await expect(page.getByRole('navigation', { name: 'القائمة الرئيسية' })).toHaveCount(0);
  await expect(page.getByRole('contentinfo')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'الكتاب', exact: false }).first()).toHaveAttribute('href', `/books/${READER_BOOK.slug}`);
});

test('«التالية» and «السابقة» turn pages, and ArrowLeft is next (right-to-left)', async ({ page }) => {
  await page.goto(read(1));
  await page.getByRole('link', { name: 'التالية' }).click();
  await expect(page).toHaveURL(new RegExp(`${read(2)}$`));
  await expect(sheet(page)).toContainText('الصفحة 2،');
  await page.getByRole('link', { name: 'السابقة' }).click();
  await expect(page).toHaveURL(new RegExp(`${read(1)}$`));
  await expect(sheet(page)).toContainText('الصفحة 1،'); // like a reader, press keys once the page is there
  await page.keyboard.press('ArrowLeft');
  await expect(page).toHaveURL(new RegExp(`${read(2)}$`));
  await expect(sheet(page)).toContainText('الصفحة 2،');
  await page.keyboard.press('ArrowRight');
  await expect(page).toHaveURL(new RegExp(`${read(1)}$`));
});

test('the first page has no «السابقة» and the last has no «التالية»', async ({ page }) => {
  await page.goto(read(1));
  await expect(page.getByRole('link', { name: 'السابقة' })).toHaveCount(0);
  await page.goto(read(12));
  await expect(page.getByRole('link', { name: 'التالية' })).toHaveCount(0);
});

test('the chapter menu jumps to a chapter', async ({ page }) => {
  await page.goto(read(1));
  await page.getByText('الفصول').click();
  await page.getByRole('link', { name: 'الفصل الثالث' }).click();
  await expect(page).toHaveURL(new RegExp(`${read(9)}$`));
  await expect(sheet(page)).toContainText('الصفحة 9،');
});

test('font size and night mode are remembered', async ({ page }) => {
  await page.goto(read(1));
  await page.getByRole('button', { name: 'الوضع الليلي' }).click();
  await page.locator('summary[aria-label="حجم الخط"]').click();
  await page.getByRole('button', { name: 'خط كبير' }).click();
  const html = page.locator('html');
  await expect(html).toHaveAttribute('data-reader-theme', 'night');
  await expect(html).toHaveAttribute('data-reader-size', 'l');
  await page.reload();
  await expect(html).toHaveAttribute('data-reader-theme', 'night');
  await expect(html).toHaveAttribute('data-reader-size', 'l');
  await expect(page.getByRole('button', { name: 'الوضع الليلي' })).toHaveAttribute('aria-pressed', 'true');
});

test('the last page closes the book with its source and licence', async ({ page }) => {
  await page.goto(read(12));
  await expect(page.getByRole('heading', { name: 'خلصت الكتاب!' })).toBeVisible();
  const source = page.getByRole('region', { name: 'المصدر والرخصة' });
  await expect(source).toContainText(READER_BOOK.sourceName);
  await expect(source).toContainText(READER_BOOK.license);
});

test.describe('pages that are not pages (Review Focus 1)', () => {
  for (const bad of ['99999', '13', 'abc', '1.5', '-1']) {
    test(`/${bad} is not found`, async ({ page }) => {
      await page.goto(read(bad));
      await notFound(page);
    });
  }

  test('/0 goes to page 1', async ({ page }) => {
    await page.goto(read(0));
    await expect(page).toHaveURL(new RegExp(`${read(1)}$`));
  });

  test('a book without text is not readable yet', async ({ page }) => {
    await page.goto(`/read/${COMING_SOON_BOOK.slug}/1`);
    await notFound(page);
  });
});

test('/read/<slug> opens the book', async ({ page }) => {
  await page.goto(`/read/${READER_BOOK.slug}`);
  await expect(page).toHaveURL(new RegExp(`${read(1)}$`));
});

test.describe('on a touch screen', () => {
  test.use({ hasTouch: true, viewport: { width: 375, height: 812 } });

  test('tapping the left edge turns to the next page, the right edge back', async ({ page }) => {
    await page.goto(read(2));
    const box = (await sheet(page).boundingBox())!;
    await sheet(page).tap({ position: { x: 20, y: box.height / 2 } });
    await expect(page).toHaveURL(new RegExp(`${read(3)}$`));
    const box2 = (await sheet(page).boundingBox())!;
    await sheet(page).tap({ position: { x: box2.width - 20, y: box2.height / 2 } });
    await expect(page).toHaveURL(new RegExp(`${read(2)}$`));
  });
});
