import { test, expect } from './fixtures';
import { READER_BOOK } from './helpers/reader-book';

const read = (n: number) => `/read/${READER_BOOK.slug}/${n}`;

test('what a guest read joins their account when they sign in, on any device', async ({ page, browser, baseURL, createVerifiedAccount }) => {
  const a = await createVerifiedAccount();

  // As a guest: read page 3 for 15 seconds.
  await page.clock.install();
  await page.goto(read(3));
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('kymk:progress') ?? '{}').books)).toMatchObject({
    [READER_BOOK.slug]: { page: 3 },
  });
  await page.clock.runFor(15_000);

  // Sign in: the guest reading is sent to the account once.
  const imported = page.waitForResponse((r) => r.url().endsWith('/api/reading/import') && r.status() === 204);
  await page.goto('/auth/sign-in');
  await page.getByLabel('الإيميل').fill(a.email);
  await page.getByLabel('كلمة المرور', { exact: true }).fill(a.password);
  await page.getByRole('button', { name: 'سجّل دخولك' }).click();
  await expect(page).toHaveURL(/\/my$/);
  await imported;
  await expect
    .poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('kymk:progress') ?? '{}').importedFor))
    .toEqual(expect.any(String));

  // Another device opens the book where the guest left it.
  const other = await browser.newContext({ baseURL });
  const phone = await other.newPage();
  await phone.goto('/auth/sign-in');
  await phone.getByLabel('الإيميل').fill(a.email);
  await phone.getByLabel('كلمة المرور', { exact: true }).fill(a.password);
  await phone.getByRole('button', { name: 'سجّل دخولك' }).click();
  await expect(phone).toHaveURL(/\/my$/);
  await phone.goto(`/read/${READER_BOOK.slug}`);
  await expect(phone).toHaveURL(new RegExp(`${read(3)}$`));
  await other.close();
});

test('the import API refuses guests and other sites', async ({ request, baseURL }) => {
  const data = { books: [], days: [] };
  expect((await request.post('/api/reading/import', { headers: { origin: baseURL! }, data })).status()).toBe(401);
  expect((await request.post('/api/reading/import', { headers: { origin: 'https://evil.example' }, data })).status()).toBe(403);
});
