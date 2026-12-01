import { afterEach, expect, test, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

test('server start fails and names the missing key when DATABASE_URL is absent', async () => {
  vi.stubEnv('NEXT_RUNTIME', 'nodejs');
  vi.stubEnv('DATABASE_URL', undefined as unknown as string);
  const { register } = await import('@/instrumentation');
  await expect(register()).rejects.toThrow(/DATABASE_URL/);
});
