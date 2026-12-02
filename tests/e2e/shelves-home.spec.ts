import type { Page } from '@playwright/test';
import { test, expect } from './fixtures';
import { READER_BOOK } from './helpers/reader-book';

async function signIn(page: Page, a: { email: string; password: string }) {
  await page.goto('/auth/sign-in');
  await page.getByLabel('الإيميل').fill(a.email);
  await page.getByLabel('كلمة المرور', { exact: true }).fill(a.password);
  await page.getByRole('button', { name: 'سجّل دخولك' }).click();
  await expect(page).toHaveURL(/\/my$/);
}

/** Click a shelf button and wait until the server has saved it. */
const press = (page: Page, name: string) =>
  Promise.all([
    page.waitForResponse((r) => r.request().method() === 'POST' && r.url().includes('/books/') && r.ok()),
    page.getByRole('button', { name }).click(),
  ]);

const resumeOnHome = (page: Page) => page.getByRole('region', { name: 'كمّل من حيث وقفت' });

test.describe('shelf buttons on the book page', () => {
  test('a reader stars a book, and it shows in «مكتبتي» → «المفضلة»', async ({ page, createVerifiedAccount }) => {
    test.slow(); // sign-in, three saves and four page loads against the remote database
    await signIn(page, await createVerifiedAccount());
    await page.goto(`/books/${READER_BOOK.slug}`);
    const star = page.getByRole('button', { name: 'المفضلة' });
    await expect(star).toHaveAttribute('aria-pressed', 'false');
    await press(page, 'المفضلة');
    await expect(star).toHaveAttribute('aria-pressed', 'true');
    await press(page, 'أريد قراءته');
    await expect(page.getByRole('button', { name: 'أريد قراءته' })).toHaveAttribute('aria-pressed', 'true');

    await page.goto('/my');
    await page.getByRole('tab', { name: /المفضلة/ }).click();
    await expect(page.getByRole('tabpanel')).toContainText(READER_BOOK.title);

    // And off again.
    await page.goto(`/books/${READER_BOOK.slug}`);
    await press(page, 'المفضلة');
    await expect(page.getByRole('button', { name: 'المفضلة' })).toHaveAttribute('aria-pressed', 'false');
    await page.reload();
    await expect(page.getByRole('button', { name: 'المفضلة' })).toHaveAttribute('aria-pressed', 'false');
  });

  test('a guest is invited to sign up instead, and comes back to the book', async ({ page }) => {
    await page.goto(`/books/${READER_BOOK.slug}`);
    await expect(page.getByRole('button', { name: 'المفضلة' })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'سجّل عشان تحفظ الكتاب في رفوفك' })).toHaveAttribute(
      'href',
      `/auth/sign-up?next=${encodeURIComponent(`/books/${READER_BOOK.slug}`)}`,
    );
  });
});

test.describe('reading cards on the homepage', () => {
  test('a new visitor sees none', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1, name: 'لكل كتابٍ حكاية' })).toBeVisible();
    await expect(resumeOnHome(page)).toHaveCount(0);
  });

  test('a guest who opened a book is offered to carry on', async ({ page }) => {
    await page.goto(`/read/${READER_BOOK.slug}/4`);
    await expect.poll(() => page.evaluate(() => localStorage.getItem('kymk:progress'))).toContain('"page":4');
    await page.goto('/');
    await expect(resumeOnHome(page)).toContainText(READER_BOOK.title);
    await expect(resumeOnHome(page)).toContainText('صفحة 4 من 12');
    await expect(resumeOnHome(page).getByRole('link', { name: `كمّل «${READER_BOOK.title}»` })).toHaveAttribute(
      'href',
      `/read/${READER_BOOK.slug}`,
    );
  });

  test('an account sees its latest book and its streak', async ({ page, baseURL, createVerifiedAccount }) => {
    await signIn(page, await createVerifiedAccount());
    const res = await page.request.post('/api/reading/progress', {
      headers: { origin: baseURL! },
      data: { slug: READER_BOOK.slug, page: 8, counted: 1 },
    });
    expect(res.status()).toBe(204);
    await page.goto('/');
    await expect(resumeOnHome(page)).toContainText('صفحة 8 من 12');
    await expect(page.getByRole('region', { name: 'سلسلة القراءة' })).toContainText('يوم واحد');
  });
});
