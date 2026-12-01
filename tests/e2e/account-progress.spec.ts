import type { Page } from '@playwright/test';
import { test, expect } from './fixtures';
import { READER_BOOK } from './helpers/reader-book';

const read = (n: number) => `/read/${READER_BOOK.slug}/${n}`;
const API = '/api/reading/progress';

async function signIn(page: Page, a: { email: string; password: string }) {
  await page.goto('/auth/sign-in');
  await page.getByLabel('الإيميل').fill(a.email);
  await page.getByLabel('كلمة المرور', { exact: true }).fill(a.password);
  await page.getByRole('button', { name: 'سجّل دخولك' }).click();
  await expect(page).toHaveURL(/\/my$/);
}

test.describe('the progress API (Review Focus 2)', () => {
  test('refuses requests without a session', async ({ request, baseURL }) => {
    const res = await request.post(API, { headers: { origin: baseURL! }, data: { slug: READER_BOOK.slug, page: 2, counted: 1 } });
    expect(res.status()).toBe(401);
  });

  test('refuses another site, even with a session', async ({ page, createVerifiedAccount }) => {
    await signIn(page, await createVerifiedAccount());
    const res = await page.request.post(API, {
      headers: { origin: 'https://evil.example' },
      data: { slug: READER_BOOK.slug, page: 2, counted: 1 },
    });
    expect(res.status()).toBe(403);
  });

  test('rejects nonsense and unknown books', async ({ page, baseURL, createVerifiedAccount }) => {
    await signIn(page, await createVerifiedAccount());
    const post = (data: unknown) => page.request.post(API, { headers: { origin: baseURL! }, data });
    expect((await post({ slug: READER_BOOK.slug, page: 'two', counted: 1 })).status()).toBe(400);
    expect((await post({ slug: 'no-such-book', page: 1, counted: 1 })).status()).toBe(404);
    expect((await post({ slug: READER_BOOK.slug, page: 3, counted: 1 })).status()).toBe(204);
  });
});

test('a signed-in reader picks up on another device where they stopped', async ({ page, browser, baseURL, createVerifiedAccount }) => {
  const a = await createVerifiedAccount();
  await signIn(page, a);

  await page.clock.install();
  await page.goto(read(5));
  await expect(page.getByRole('article')).toContainText('الصفحة 5،');
  await page.clock.runFor(15_000);
  let saved = false;
  page.on('response', (r) => {
    if (r.url().endsWith(API) && r.request().postDataJSON()?.page === 6 && r.status() === 204) saved = true;
  });
  await page.getByRole('link', { name: 'التالية' }).click();
  await expect(page.getByRole('article')).toContainText('الصفحة 6،');
  // Page 6 reaches the server with a 30-second batch. Under load the reader may start tracking
  // page 6 a moment after its text shows, so keep the clock moving until that batch lands.
  await expect
    .poll(
      async () => {
        await page.clock.runFor(10_000);
        return saved;
      },
      { timeout: 20_000 },
    )
    .toBe(true);

  // Another device: a fresh browser, same account.
  const other = await browser.newContext({ baseURL });
  const phone = await other.newPage();
  await signIn(phone, a);
  await phone.goto(`/read/${READER_BOOK.slug}`);
  await expect(phone).toHaveURL(new RegExp(`${read(6)}$`));
  await other.close();
});
