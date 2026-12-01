import { test, expect } from './fixtures';

const nav = (page: import('@playwright/test').Page) => page.getByRole('navigation', { name: 'القائمة الرئيسية' });

test('signed-out visitors see browse links and account invitations', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  for (const name of ['الرئيسية', 'الأقسام', 'البحث', 'سجّل دخولك', 'أنشئ حسابك']) {
    await expect(nav(page).getByRole('link', { name })).toBeVisible();
  }
  await expect(nav(page).getByRole('link', { name: 'مكتبتي' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'كان يا ما كان', exact: true }).first()).toHaveAttribute('href', '/');
});

test('signed-in readers see مكتبتي and can sign out from the header', async ({ page, createVerifiedAccount }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const a = await createVerifiedAccount();
  await page.goto('/auth/sign-in');
  await page.getByLabel('الإيميل').fill(a.email);
  await page.getByLabel('كلمة المرور', { exact: true }).fill(a.password);
  await page.getByRole('button', { name: 'سجّل دخولك' }).click();
  await expect(page).toHaveURL(/\/my$/);
  await page.goto('/');
  await expect(nav(page).getByRole('link', { name: 'مكتبتي' })).toBeVisible();
  await expect(nav(page).getByRole('link', { name: 'سجّل دخولك' })).toHaveCount(0);
  await nav(page).getByRole('button', { name: 'سجّل خروجك' }).click();
  await expect(nav(page).getByRole('link', { name: 'سجّل دخولك' })).toBeVisible();
});

test('on a phone the menu folds behind «القائمة»', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/');
  const toggle = page.getByRole('button', { name: 'القائمة' });
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(nav(page).getByRole('link', { name: 'الأقسام' })).toBeHidden();
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(nav(page).getByRole('link', { name: 'الأقسام' })).toBeVisible();
});

test('the footer names the library', async ({ page }) => {
  await page.goto('/');
  const footer = page.getByRole('contentinfo');
  await expect(footer).toContainText('كان يا ما كان');
  await expect(footer).toContainText('كتب مجانية من التراث العربي');
});

test('«الرئيسية» leads home and is marked as the current page only there', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/sections');
  const home = nav(page).getByRole('link', { name: 'الرئيسية' });
  await expect(home).not.toHaveAttribute('aria-current', 'page');
  await expect(nav(page).getByRole('link', { name: 'الأقسام' })).toHaveAttribute('aria-current', 'page');
  await home.click();
  await expect(page).toHaveURL(/\/$/);
  await expect(nav(page).getByRole('link', { name: 'الرئيسية' })).toHaveAttribute('aria-current', 'page');
});
