import { test, expect } from '@playwright/test';

test('every page carries the security headers', async ({ request }) => {
  const res = await request.get('/');
  const h = res.headers();
  expect(h['content-security-policy']).toContain("default-src 'self'");
  expect(h['content-security-policy']).toContain("frame-ancestors 'none'");
  expect(h['content-security-policy']).toContain("object-src 'none'");
  expect(h['x-content-type-options']).toBe('nosniff');
  expect(h['referrer-policy']).toBe('strict-origin-when-cross-origin');
  expect(h['x-frame-options']).toBe('DENY');
  expect(h['permissions-policy']).toContain('camera=()');
});

test('the home page runs with the CSP and no violations', async ({ page }) => {
  const violations: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error' && /Content Security Policy/i.test(msg.text())) violations.push(msg.text());
  });
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('لكل كتابٍ حكاية');
  await page.waitForLoadState('networkidle');
  expect(violations).toEqual([]);
});

test('anonymous visitors to /my are sent to sign-in and back', async ({ page }) => {
  await page.goto('/my');
  await expect(page).toHaveURL(/\/auth\/sign-in\?next=%2Fmy$/);
});

test('anonymous visitors to /admin are sent to sign-in and back', async ({ page }) => {
  await page.goto('/admin');
  await expect(page).toHaveURL(/\/auth\/sign-in\?next=%2Fadmin$/);
});

test('the trial inbox does not exist in a production build', async ({ request }) => {
  const res = await request.get('/dev/mailbox');
  expect(res.status()).toBe(404);
});
