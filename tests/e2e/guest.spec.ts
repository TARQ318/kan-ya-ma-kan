import { test, expect } from './fixtures';

for (const path of ['/auth/sign-in', '/auth/sign-up']) {
  test(`${path} offers «تابع كزائر», which lands on the sections, signed out`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(path);
    await expect(page.getByText('تقدر تتصفح وتقرأ بدون حساب')).toBeVisible();
    await page.getByRole('link', { name: 'تابع كزائر' }).click();
    await expect(page).toHaveURL(/\/sections$/);
    const nav = page.getByRole('navigation', { name: 'القائمة الرئيسية' });
    await expect(nav.getByRole('link', { name: 'سجّل دخولك' })).toBeVisible();
  });
}

test('«تابع كزائر» returns to the page the visitor came from', async ({ page }) => {
  await page.goto(`/auth/sign-up?next=${encodeURIComponent('/books/kalila-wa-dimna')}`);
  await page.getByRole('link', { name: 'تابع كزائر' }).click();
  await expect(page).toHaveURL(/\/books\/kalila-wa-dimna$/);
});

test('«تابع كزائر» never sends a guest to an account-only page', async ({ page }) => {
  await page.goto(`/auth/sign-in?next=${encodeURIComponent('/my')}`);
  await expect(page.getByRole('link', { name: 'تابع كزائر' })).toHaveAttribute('href', '/sections');
});
