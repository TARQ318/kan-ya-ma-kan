import { test, expect } from '@playwright/test';

test('the Better Auth route is mounted under /api/auth', async ({ request }) => {
  const res = await request.get('/api/auth/ok');
  expect(res.status()).toBe(200);
  expect(await res.json()).toEqual({ ok: true });
});
