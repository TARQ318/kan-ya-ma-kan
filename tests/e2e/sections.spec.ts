import { test, expect } from './fixtures';

const SECTION_NAMES = [
  'السيرة النبوية',
  'الثقافة الدينية والأخلاق',
  'التاريخ الإسلامي',
  'التاريخ العربي',
  'الملاحم والسِّيَر الشعبية',
  'الأدب والحكمة',
  'الرحلات والجغرافيا',
  'العلم والفكر في الحضارة الإسلامية',
];

test('/sections lists all eight, in order, each with its rule and book count', async ({ page }) => {
  await page.goto('/sections');
  await expect(page).toHaveTitle('الأقسام · كان يا ما كان');
  await expect(page.getByRole('heading', { level: 1, name: 'الأقسام' })).toBeVisible();
  const headings = page.getByRole('main').getByRole('heading', { level: 2 });
  await expect(headings).toHaveText(SECTION_NAMES);

  const arab = page.getByRole('link', { name: /التاريخ العربي/ });
  await expect(arab).toHaveAttribute('href', '/sections/arab-history');
  await expect(arab).toContainText('العرب قبل الإسلام، والقبائل والأنساب، وجزيرة العرب وأيامها');
  await expect(arab).toContainText(/(كتاب واحد|كتابان|\d+ كتب|\d+ كتابًا)$/); // the count grows with the library
});

test('a section page shows its name, rule and books', async ({ page }) => {
  const res = await page.goto('/sections/arab-history');
  expect(res?.status()).toBe(200);
  await expect(page).toHaveTitle('التاريخ العربي · كان يا ما كان');
  await expect(page.getByRole('heading', { level: 1, name: 'التاريخ العربي' })).toBeVisible();
  await expect(page.getByText('العرب قبل الإسلام، والقبائل والأنساب، وجزيرة العرب وأيامها')).toBeVisible();
  await expect(page.getByRole('img', { name: 'غلاف كتاب صفة جزيرة العرب' })).toBeVisible();
  await expect(page.getByRole('img', { name: 'غلاف كتاب جمهرة أنساب العرب' })).toBeVisible();
  // One page of books, so no pagination.
  await expect(page.getByRole('navigation', { name: 'الصفحات' })).toHaveCount(0);
});

test('the breadcrumb leads back to all sections', async ({ page }) => {
  await page.goto('/sections/travels');
  await page.getByRole('navigation', { name: 'مسار الصفحة' }).getByRole('link', { name: 'الأقسام' }).click();
  await expect(page).toHaveURL(/\/sections$/);
});

for (const bad of ['999', 'abc', '0', '-2', '1.5']) {
  test(`?page=${bad} still shows the books with status 200 (Review Focus 5)`, async ({ page }) => {
    const res = await page.goto(`/sections/epics?page=${bad}`);
    expect(res?.status()).toBe(200);
    await expect(page.getByRole('img', { name: 'غلاف كتاب ألف ليلة وليلة' })).toBeVisible();
  });
}

// With Cache Components the prerendered shell starts streaming before the page runs, so
// notFound() keeps status 200 but renders the not-found page and adds noindex
// (node_modules/next/dist/docs/01-app/03-api-reference/04-functions/not-found.md).
test('an unknown section shows the not-found page and is never indexed', async ({ page }) => {
  await page.goto('/sections/no-such-section');
  await expect(page.getByRole('heading', { level: 1, name: 'هذي الصفحة مو موجودة' })).toBeVisible();
  await expect(page.locator('meta[name="robots"][content*="noindex"]').first()).toBeAttached();
  await expect(page.getByRole('img', { name: /^غلاف كتاب / })).toHaveCount(0);
});

test('a book card on a section page links to the book', async ({ page }) => {
  await page.goto('/sections/literature');
  await expect(page.getByRole('link', { name: /كليلة ودمنة/ })).toHaveAttribute('href', '/books/kalila-wa-dimna');
});
