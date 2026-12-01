import { test as base, expect, type APIRequestContext } from '@playwright/test';
import { readLastEmail } from './helpers/mailbox';

export const E2E_EMAIL_DOMAIN = 'e2e.kymk.example.com';

type Account = { name: string; email: string; password: string };

const randomIp = () => `10.${(Math.random() * 255) | 0}.${(Math.random() * 255) | 0}.${(Math.random() * 254 + 1) | 0}`;

/**
 * Each test gets its own client IP (rate limits are per IP) and a fresh, unique account it can use.
 * Every e2e account uses E2E_EMAIL_DOMAIN; global teardown deletes them.
 */
export const test = base.extend<{ account: Account; createVerifiedAccount: (a?: Partial<Account>) => Promise<Account> }>({
   
  extraHTTPHeaders: async ({}, provide) => {
    await provide({ 'x-forwarded-for': randomIp() });
  },
   
  account: async ({}, provide, testInfo) => {
    const id = `${Date.now()}-${testInfo.workerIndex}-${Math.random().toString(36).slice(2, 8)}`;
    await provide({ name: 'قارئ تجريبي', email: `e2e-${id}@${E2E_EMAIL_DOMAIN}`, password: 'kalimat-sirr-e2e-1' });
  },
  createVerifiedAccount: async ({ request, account, baseURL }, provide) => {
    await provide(async (overrides = {}) => {
      const a = { ...account, ...overrides };
      await apiSignUp(request, baseURL!, a);
      const mail = await readLastEmail(a.email, { subject: 'أكّد إيميلك في «كان يا ما كان»' });
      const res = await request.get(mail.link, { maxRedirects: 0 });
      expect(res.status()).toBe(302);
      return a;
    });
  },
});

export async function apiSignUp(request: APIRequestContext, baseURL: string, a: Account) {
  const res = await request.post('/api/auth/sign-up/email', {
    headers: { origin: baseURL },
    data: { name: a.name, email: a.email, password: a.password, callbackURL: '/auth/verified?next=%2Fmy' },
  });
  expect(res.status()).toBe(200);
}

export { expect };
