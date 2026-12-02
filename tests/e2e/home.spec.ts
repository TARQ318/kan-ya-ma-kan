import { test, expect } from './fixtures';

const SECTION_SLUGS = [
  'seerah',
  'religious-culture',
  'islamic-history',
  'arab-history',
  'epics',
  'literature',
  'travels',
  'science-thought',
];

test('the hero greets the reader and searches the library', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'لكل كتابٍ حكاية' })).toBeVisible();
  const search = page.getByRole('search');
  await search.getByRole('searchbox', { name: 'ابحث في المكتبة' }).fill('ابن خلدون');
  await search.getByRole('button', { name: 'ابحث' }).click();
  await expect(page).toHaveURL(/\/search\?q=/);
  expect(new URL(page.url()).searchParams.get('q')).toBe('ابن خلدون');
});

test('the sections strip links to all eight sections in order', async ({ page }) => {
  await page.goto('/');
  const links = page.getByRole('navigation', { name: 'أقسام المكتبة' }).getByRole('link');
  await expect(links).toHaveCount(8);
  const hrefs = await links.evaluateAll((els) => els.map((el) => el.getAttribute('href')));
  expect(hrefs).toEqual(SECTION_SLUGS.map((slug) => `/sections/${slug}`));
});

test('«وصل حديثًا» shows at least eight books with covers that link to their pages', async ({ page }) => {
  await page.goto('/');
  const shelf = page.getByRole('region', { name: 'وصل حديثًا' });
  await expect(shelf.getByRole('img', { name: /^غلاف كتاب / })).toHaveCount(8);
  const bookLinks = shelf.getByRole('list').getByRole('link');
  await expect(bookLinks).toHaveCount(8);
  for (const href of await bookLinks.evaluateAll((els) => els.map((el) => el.getAttribute('href')))) {
    expect(href).toMatch(/^\/books\/[a-z0-9-]+$/);
  }
});

test('signed-out visitors are invited to read without an account', async ({ page }) => {
  await page.goto('/');
  const main = page.getByRole('main');
  await expect(main.getByText('اقرأ بدون حساب، وسجّل متى ما حبيت عشان نحفظ لك مكانك')).toBeVisible();
  await expect(main.getByRole('link', { name: 'أنشئ حسابك' })).toHaveAttribute('href', '/auth/sign-up');
});

test('signed-in readers do not see the invitation', async ({ page, createVerifiedAccount }) => {
  const a = await createVerifiedAccount();
  await page.goto('/auth/sign-in');
  await page.getByLabel('الإيميل').fill(a.email);
  await page.getByLabel('كلمة المرور', { exact: true }).fill(a.password);
  await page.getByRole('button', { name: 'سجّل دخولك' }).click();
  await expect(page).toHaveURL(/\/my$/);
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'لكل كتابٍ حكاية' })).toBeVisible();
  await expect(page.getByRole('main').getByText('اقرأ بدون حساب')).toHaveCount(0);
});

test('nothing overflows sideways on a 375 px phone', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(width).toBeLessThanOrEqual(375);
});
