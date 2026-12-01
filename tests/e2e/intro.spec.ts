import { test, expect, type Page } from '@playwright/test';

// Every other spec starts with the intro already seen (playwright.config.ts); these start fresh.
test.use({ storageState: { cookies: [], origins: [] } });

const dialog = (page: Page) => page.getByRole('dialog', { name: 'مشهد الافتتاح' });
const hero = (page: Page) => page.getByRole('heading', { level: 1, name: 'لكل كتابٍ حكاية' });

test('a first visit plays the intro, then lands on the homepage', async ({ page }) => {
  await page.goto('/');
  await expect(dialog(page)).toBeVisible();
  await expect(dialog(page).getByRole('button', { name: 'افتح باب المكتبة' })).toBeFocused();
  await expect(dialog(page)).toHaveCount(0, { timeout: 6_000 });
  await expect(hero(page)).toBeVisible();
});

test('a second visit never shows it again (Review Focus 4)', async ({ page }) => {
  await page.goto('/');
  await expect(dialog(page)).toBeVisible();
  await page.reload();
  await expect(hero(page)).toBeVisible();
  await page.waitForTimeout(2_500); // past the 2 s auto-open
  await expect(dialog(page)).toHaveCount(0);
});

test('the door opens it early, and «تخطَّ» removes it at once so taps reach the page', async ({ page }) => {
  await page.goto('/');
  await dialog(page).getByRole('button', { name: 'تخطَّ' }).click();
  await expect(dialog(page)).toHaveCount(0, { timeout: 500 });
  await page.getByRole('navigation', { name: 'أقسام المكتبة' }).getByRole('link', { name: 'التاريخ العربي' }).click();
  await expect(page).toHaveURL(/\/sections\/arab-history$/);
});

test('Escape skips it', async ({ page }) => {
  await page.goto('/');
  await expect(dialog(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog(page)).toHaveCount(0, { timeout: 500 });
});

test('with reduced motion it never appears', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(hero(page)).toBeVisible();
  await page.waitForTimeout(2_500);
  await expect(dialog(page)).toHaveCount(0);
});

test.describe('replaying it on purpose', () => {
  // A returning visitor: the intro is marked seen.
  test.use({
    storageState: {
      cookies: [],
      origins: [{ origin: 'http://localhost:3100', localStorage: [{ name: 'kymk:intro-seen', value: '1' }] }],
    },
  });

  test('the footer link «شاهد المشهد الافتتاحي» plays it again, then the address is clean', async ({ page }) => {
    await page.goto('/sections');
    await page.getByRole('contentinfo').getByRole('link', { name: 'شاهد المشهد الافتتاحي' }).click();
    await expect(dialog(page)).toBeVisible();
    await expect(page).toHaveURL(/\/$/);
    await dialog(page).getByRole('button', { name: 'تخطَّ' }).click();
    await page.reload();
    await page.waitForTimeout(2_500);
    await expect(dialog(page)).toHaveCount(0);
  });

  test('/?intro=1 plays it even with reduced motion, because the reader asked for it', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/?intro=1');
    await expect(dialog(page)).toBeVisible();
  });
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('the homepage is all there and nothing covers it', async ({ page }) => {
    await page.goto('/');
    await expect(hero(page)).toBeVisible();
    await expect(dialog(page)).toHaveCount(0);
    expect(await page.locator('html').getAttribute('data-intro')).toBeNull();
  });
});
