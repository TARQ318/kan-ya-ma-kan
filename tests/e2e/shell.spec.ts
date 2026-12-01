import { test, expect } from '@playwright/test';

test('shell is Arabic RTL with Amiri', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('كان يا ما كان');
  const font = await page.locator('h1').evaluate((el) => getComputedStyle(el).fontFamily);
  expect(font).toMatch(/Amiri/i);
});
