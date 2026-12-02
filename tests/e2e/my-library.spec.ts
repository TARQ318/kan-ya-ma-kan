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

test('a new reader sees an inviting, empty «مكتبتي»', async ({ page, createVerifiedAccount }) => {
  const a = await createVerifiedAccount();
  await signIn(page, a);
  await expect(page.getByRole('heading', { level: 1, name: `أهلًا ${a.name}` })).toBeVisible();
  await expect(page.getByText('ابدأ سلسلتك اليوم')).toBeVisible();
  await expect(page.getByRole('link', { name: 'تصفّح الأقسام' }).first()).toHaveAttribute('href', '/sections');
});

test('after reading, «مكتبتي» shows where I stopped, my streak and my shelf', async ({ page, baseURL, createVerifiedAccount }) => {
  await signIn(page, await createVerifiedAccount());
  const res = await page.request.post('/api/reading/progress', {
    headers: { origin: baseURL! },
    data: { slug: READER_BOOK.slug, page: 6, counted: 3 },
  });
  expect(res.status()).toBe(204);
  await page.reload();

  const resume = page.getByRole('region', { name: 'كمّل من حيث وقفت' });
  await expect(resume).toContainText(READER_BOOK.title);
  await expect(resume).toContainText('صفحة 6 من 12');
  await expect(resume.getByRole('link', { name: `كمّل «${READER_BOOK.title}»` })).toHaveAttribute('href', `/read/${READER_BOOK.slug}`);

  const streak = page.getByRole('region', { name: 'سلسلة القراءة' });
  await expect(streak).toContainText('يوم واحد');
  await expect(streak).toContainText('اليوم: 3 من 10 صفحات');

  await page.getByRole('tab', { name: /أقرأه الآن/ }).click();
  await expect(page.getByRole('tabpanel')).toContainText(READER_BOOK.title);
  await page.getByRole('tab', { name: /قرأته/ }).click();
  await expect(page.getByRole('tabpanel')).toContainText('لسه ما خلصت كتاب');
});

test('the daily goal and the yearly challenge are saved', async ({ page, createVerifiedAccount }) => {
  await signIn(page, await createVerifiedAccount());
  const streak = page.getByRole('region', { name: 'سلسلة القراءة' });
  await streak.getByRole('button', { name: '20 صفحةً' }).click();
  await expect(streak.getByRole('button', { name: '20 صفحةً' })).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await expect(streak).toContainText('اليوم: 0 من 20 صفحةً');

  const challenge = page.getByRole('region', { name: /تحدي \d{4}/ });
  await challenge.getByLabel('كم كتاب تبي تقرأ هالسنة؟').fill('12');
  await challenge.getByRole('button', { name: 'ابدأ التحدي' }).click();
  await expect(challenge).toContainText('0 من 12');
  await page.reload();
  await expect(challenge).toContainText('0 من 12');
});
