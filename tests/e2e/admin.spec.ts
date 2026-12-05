import type { Page } from '@playwright/test';
import { Client } from 'pg';
import { test, expect } from './fixtures';

async function withDb<T>(run: (db: Client) => Promise<T>): Promise<T> {
  const db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  try {
    return await run(db);
  } finally {
    await db.end();
  }
}

async function signInAsAdmin(page: Page, a: { email: string; password: string }) {
  await withDb((db) => db.query(`update "user" set role = 'admin' where email = $1`, [a.email]));
  await page.goto('/auth/sign-in?next=%2Fadmin');
  await page.getByLabel('الإيميل').fill(a.email);
  await page.getByLabel('كلمة المرور', { exact: true }).fill(a.password);
  await page.getByRole('button', { name: 'سجّل دخولك' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'لوحة الأدمن' })).toBeVisible();
}

test('the admin sees the numbers that matter on the first page', async ({ page, createVerifiedAccount }) => {
  await signInAsAdmin(page, await createVerifiedAccount());
  const numbers = page.getByRole('region', { name: 'الأرقام' });
  for (const label of ['المسجّلين', 'قرأوا اليوم', 'صفحات اليوم', 'إيميلات اليوم']) {
    await expect(numbers).toContainText(label);
  }
  await expect(page.getByRole('region', { name: 'أكثر الكتب قراءة' })).toBeVisible();
  await expect(page.getByText('آخر تحديث للموقع:')).toBeVisible();
});

test('the admin sees who signed up, with their email half hidden', async ({ page, createVerifiedAccount }) => {
  const id = `${Date.now()}${test.info().workerIndex}`;
  const admin = await createVerifiedAccount({ name: `أدمن ${id}` });
  await signInAsAdmin(page, admin);
  const members = page.getByRole('region', { name: 'آخر المسجّلين' });
  const me = members.getByRole('row').filter({ hasText: `أدمن ${id}` });
  await expect(me).toContainText(`${admin.email.slice(0, 2)}…@`);
  await expect(me).toContainText('اليوم');
  await expect(me).toContainText('الإيميل');
  await expect(members).not.toContainText(admin.email);
});

test('the admin edits a book, hides it and publishes it again, and the site follows at once', async ({ page, createVerifiedAccount }) => {
  // Sign-up, sign-in, two saves and two visitor checks: past 30 s against the Ohio database from Saudi Arabia.
  test.slow();
  const id = `${Date.now()}-${test.info().workerIndex}`;
  const slug = `e2e-admin-book-${id}`;
  const title = `كتاب الأدمن ${id}`;
  await withDb((db) =>
    db.query(
      `insert into books (slug, title, author_id, section_id, description, status, published_at)
       values ($1, $2, (select id from authors where slug = 'folk-tradition'), (select id from sections where slug = 'epics'),
               'الوصف القديم', 'published', now())`,
      [slug, title],
    ),
  );
  try {
    await signInAsAdmin(page, await createVerifiedAccount());
    await page.getByRole('link', { name: 'الكتب' }).click();
    await expect(page).toHaveURL(/\/admin\/books$/);
    await page.getByRole('link', { name: `عدّل «${title}»`, exact: true }).click();

    await page.getByLabel('الوصف').fill('وصف كتبه الأدمن');
    await page.getByLabel('الحالة').selectOption({ label: 'مخفي' });
    await page.getByRole('button', { name: 'احفظ' }).click();
    await expect(page.getByRole('status')).toContainText('انحفظ. الكتاب الحين مخفي');

    const visitor = await page.context().newPage();
    await visitor.goto(`/books/${slug}`);
    await expect(visitor.getByRole('heading', { level: 1, name: 'هذي الصفحة مو موجودة' })).toBeVisible();
    await visitor.close();

    await page.getByLabel('الحالة').selectOption({ label: 'منشور' });
    await page.getByRole('button', { name: 'احفظ' }).click();
    await expect(page.getByRole('status')).toContainText('انحفظ. الكتاب الحين منشور');

    await page.goto(`/books/${slug}`);
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
    await expect(page.getByText('وصف كتبه الأدمن')).toBeVisible();
  } finally {
    await withDb((db) => db.query('delete from books where slug = $1', [slug]));
  }
});
