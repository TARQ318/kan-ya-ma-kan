import { describe, expect, test } from 'vitest';
import { revalidateAccess } from '@/lib/http/revalidate';
import { parseEnv } from '@/lib/env';

const SECRET = 'r'.repeat(40);
const req = (auth?: string) => new Request('http://x/api/revalidate', { method: 'POST', headers: auth ? { authorization: auth } : {} });

describe('revalidateAccess', () => {
  test('the right bearer secret is allowed', () => {
    expect(revalidateAccess(req(`Bearer ${SECRET}`), SECRET)).toBe('ok');
  });

  test('a missing or wrong secret is refused', () => {
    expect(revalidateAccess(req(), SECRET)).toBe('unauthorized');
    expect(revalidateAccess(req(`Bearer ${'x'.repeat(40)}`), SECRET)).toBe('unauthorized');
    expect(revalidateAccess(req(`Bearer ${SECRET}x`), SECRET)).toBe('unauthorized');
    expect(revalidateAccess(req(SECRET), SECRET)).toBe('unauthorized');
  });

  test('without a secret configured the endpoint does not exist', () => {
    expect(revalidateAccess(req(`Bearer ${SECRET}`), undefined)).toBe('disabled');
  });
});

describe('REVALIDATE_SECRET', () => {
  const base = {
    DATABASE_URL: 'postgres://u:p@h/db',
    BETTER_AUTH_SECRET: 's'.repeat(32),
    BETTER_AUTH_URL: 'http://localhost:3000',
    GOOGLE_CLIENT_ID: 'id',
    GOOGLE_CLIENT_SECRET: 'secret',
    EMAIL_FROM: 'a@b.c',
    EMAIL_TRANSPORT: 'memory',
  };
  test('is optional, and at least 32 characters when set', () => {
    expect(parseEnv(base).REVALIDATE_SECRET).toBeUndefined();
    expect(parseEnv({ ...base, REVALIDATE_SECRET: SECRET }).REVALIDATE_SECRET).toBe(SECRET);
    expect(() => parseEnv({ ...base, REVALIDATE_SECRET: 'short' })).toThrow('REVALIDATE_SECRET');
  });
});
