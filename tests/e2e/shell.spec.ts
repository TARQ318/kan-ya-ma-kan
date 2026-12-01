import { test, expect } from '@playwright/test';

test('shell is Arabic RTL with Amiri', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('لكل كتابٍ حكاية');
  const font = await page.locator('h1').evaluate((el) => getComputedStyle(el).fontFamily);
  expect(font).toMatch(/Amiri/i);
});

test('Tailwind theme is applied (sand background, earth text)', async ({ page }) => {
  await page.goto('/');
  const colors = await page.locator('body').evaluate((el) => {
    const cs = getComputedStyle(el);
    return { bg: cs.backgroundColor, fg: cs.color };
  });
  expect(colors.bg).toBe('rgb(233, 216, 182)');
  expect(colors.fg).toBe('rgb(59, 42, 28)');
});
