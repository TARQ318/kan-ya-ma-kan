import type { Page } from '@playwright/test';
import { test, expect } from './fixtures';

/** Same key as src/lib/reading/local-store.ts. */
const LOCAL_PROGRESS_KEY = 'kymk:progress';

async function signIn(page: Page, a: { email: string; password: string }, next?: string) {
  await page.goto(next ? `/auth/sign-in?next=${encodeURIComponent(next)}` : '/auth/sign-in');
  await page.getByLabel('الإيميل').fill(a.email);
  await page.getByLabel('كلمة المرور', { exact: true }).fill(a.password);
  await page.getByRole('button', { name: 'سجّل دخولك' }).click();
  await expect(page).toHaveURL(next ? new RegExp(`${next}$`) : /\/my$/);
}

test('a guest at /my/settings is sent to sign-in and comes back after it', async ({ page, createVerifiedAccount }) => {
  const a = await createVerifiedAccount();
  await page.goto('/my/settings');
  await expect(page).toHaveURL(/\/auth\/sign-in\?next=%2Fmy%2Fsettings$/);
  await page.getByLabel('الإيميل').fill(a.email);
  await page.getByLabel('كلمة المرور', { exact: true }).fill(a.password);
  await page.getByRole('button', { name: 'سجّل دخولك' }).click();
  await expect(page).toHaveURL(/\/my\/settings$/);
});

test('«الإعدادات» shows my information, and a new name shows in «مكتبتي»', async ({ page, createVerifiedAccount }) => {
  const a = await createVerifiedAccount();
  await signIn(page, a);
  await page.getByRole('main').getByRole('link', { name: 'الإعدادات' }).click();
  await expect(page).toHaveURL(/\/my\/settings$/);
  await expect(page).toHaveTitle('الإعدادات · كان يا ما كان');

  const info = page.getByRole('region', { name: 'معلوماتي' });
  await expect(info.getByLabel('الاسم')).toHaveValue(a.name);
  await expect(info).toContainText(a.email);
  await expect(info).toContainText(/عضو منذ\s*\d{1,2} \S+ \d{4}/);
  await expect(info).toContainText('الإيميل');
  await expect(page.getByRole('region', { name: 'كلمة المرور' }).getByRole('link', { name: 'غيّر كلمة المرور' })).toHaveAttribute(
    'href',
    '/auth/forgot',
  );

  await info.getByLabel('الاسم').fill('x');
  await info.getByRole('button', { name: 'احفظ' }).click();
  await expect(info.getByText('الاسم لازم يكون من 2 إلى 60 حرف')).toBeVisible();

  await info.getByLabel('الاسم').fill('سارة القارئة');
  await info.getByRole('button', { name: 'احفظ' }).click();
  await expect(info.getByRole('status')).toHaveText('انحفظ اسمك');
  await page.goto('/my');
  await expect(page.getByRole('heading', { level: 1, name: 'أهلًا سارة القارئة' })).toBeVisible();
});

test('«سجّل خروجك» in the settings signs me out', async ({ page, createVerifiedAccount }) => {
  await signIn(page, await createVerifiedAccount(), '/my/settings');
  await page.getByRole('main').getByRole('button', { name: 'سجّل خروجك' }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.goto('/my/settings');
  await expect(page).toHaveURL(/\/auth\/sign-in/);
});

test('deleting my account needs the exact phrase and my password, and is final', async ({ page, createVerifiedAccount }) => {
  const a = await createVerifiedAccount();
  await signIn(page, a, '/my/settings');
  await page.evaluate((key) => localStorage.setItem(key, JSON.stringify({ v: 1, books: {}, days: { '2026-12-01': 3 }, readTotal: 3 })), LOCAL_PROGRESS_KEY);

  await page.getByRole('button', { name: 'احذف حسابي' }).click();
  const dialog = page.getByRole('dialog', { name: 'متأكد تبي تحذف حسابك؟' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('الحذف نهائي');
  const confirm = dialog.getByRole('button', { name: 'احذف حسابي نهائيًا' });

  await dialog.getByLabel('اكتب «احذف حسابي» للتأكيد').fill('احذف');
  await dialog.getByLabel('كلمة المرور').fill(a.password);
  await expect(confirm).toBeDisabled();

  await dialog.getByRole('button', { name: 'تراجع' }).click();
  await expect(dialog).toBeHidden();
  await page.getByRole('button', { name: 'احذف حسابي' }).click();

  await dialog.getByLabel('اكتب «احذف حسابي» للتأكيد').fill('احذف حسابي');
  await dialog.getByLabel('كلمة المرور').fill('not-my-password');
  await confirm.click();
  await expect(dialog.getByRole('alert')).toHaveText('كلمة المرور غير صحيحة');

  await dialog.getByLabel('كلمة المرور').fill(a.password);
  await confirm.click();
  await expect(page).toHaveURL(/\/$/);
  expect(await page.evaluate((key) => localStorage.getItem(key), LOCAL_PROGRESS_KEY)).toBeNull();
  await page.goto('/my');
  await expect(page).toHaveURL(/\/auth\/sign-in/);

  await page.goto('/auth/sign-in');
  await page.getByLabel('الإيميل').fill(a.email);
  await page.getByLabel('كلمة المرور', { exact: true }).fill(a.password);
  await page.getByRole('button', { name: 'سجّل دخولك' }).click();
  await expect(page.locator('main [role="alert"]')).toHaveText('الإيميل أو كلمة المرور غير صحيحة');
});
