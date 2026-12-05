import { test, expect } from './fixtures';
import { CONTACT_EMAIL } from '@/lib/site';

const PAGES = [
  { link: 'عن المكتبة', path: '/about', h1: 'عن «كان يا ما كان»', title: 'عن المكتبة · كان يا ما كان' },
  { link: 'تواصل معنا', path: '/contact', h1: 'تواصل معنا', title: 'تواصل معنا · كان يا ما كان' },
  { link: 'سياسة الخصوصية', path: '/privacy', h1: 'سياسة الخصوصية', title: 'سياسة الخصوصية · كان يا ما كان' },
  { link: 'شروط الاستخدام', path: '/terms', h1: 'شروط الاستخدام', title: 'شروط الاستخدام · كان يا ما كان' },
];

test('the footer is a full site footer, without the intro replay', async ({ page }) => {
  await page.goto('/');
  const footer = page.getByRole('contentinfo');
  for (const name of ['الرئيسية', 'الأقسام', 'البحث', ...PAGES.map((p) => p.link)]) {
    await expect(footer.getByRole('link', { name, exact: true })).toBeVisible();
  }
  await expect(footer.getByText('شاهد المشهد الافتتاحي')).toHaveCount(0);
  await expect(footer).toContainText(`© ${new Date().getFullYear()} كان يا ما كان`);
});

for (const p of PAGES) {
  test(`«${p.link}» opens ${p.path} with its own title`, async ({ page }) => {
    await page.goto('/');
    await page.getByRole('contentinfo').getByRole('link', { name: p.link, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${p.path}$`));
    await expect(page.getByRole('heading', { level: 1, name: p.h1 })).toBeVisible();
    await expect(page).toHaveTitle(p.title);
  });
}

test('the contact page gives the email, with ready-made subjects', async ({ page }) => {
  await page.goto('/contact');
  const main = page.getByRole('main');
  await expect(main.getByRole('link', { name: CONTACT_EMAIL })).toHaveAttribute('href', `mailto:${CONTACT_EMAIL}`);
  await expect(main.getByRole('link', { name: 'اقترح كتابًا' })).toHaveAttribute('href', new RegExp(`^mailto:${CONTACT_EMAIL}\\?subject=`));
  await expect(main.getByRole('link', { name: 'بلّغ عن خطأ في نص' })).toHaveAttribute('href', new RegExp(`^mailto:${CONTACT_EMAIL}\\?subject=`));
});

test('the privacy policy says what is kept, where, and how to delete it', async ({ page }) => {
  await page.goto('/privacy');
  const main = page.getByRole('main');
  for (const text of ['الاسم والإيميل', 'تقدّم القراءة', 'لا نبيع', 'لا إعلانات', 'كوكي', 'احذف حسابي', CONTACT_EMAIL]) {
    await expect(main).toContainText(text);
  }
});

test('search engines get a sitemap and robots rules', async ({ request }) => {
  const robots = await (await request.get('/robots.txt')).text();
  expect(robots).toContain('Disallow: /my');
  expect(robots).toContain('Disallow: /api');
  expect(robots).toMatch(/Sitemap: .+\/sitemap\.xml/);
  // Crawlers get each book's first page only, not thousands of reading pages (Vercel Fast Origin Transfer).
  expect(robots).toContain('Allow: /read/*/1$');
  expect(robots).toContain('Disallow: /read/');

  const sitemap = await (await request.get('/sitemap.xml')).text();
  expect(sitemap).toContain('/sections/arab-history</loc>');
  expect(sitemap).toContain('/books/muqaddimat-ibn-khaldun</loc>');
  expect(sitemap).toContain('/privacy</loc>');
  expect(sitemap).not.toContain('e2e-draft-book');
});

test('the site has its own icon', async ({ request }) => {
  const res = await request.get('/icon.svg');
  expect(res.status()).toBe(200);
  expect(res.headers()['content-type']).toContain('svg');
});
