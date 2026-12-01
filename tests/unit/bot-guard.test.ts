import { describe, expect, test, vi } from 'vitest';
import { guardBots, BOT_PROTECTED_PATHS } from '@/lib/auth/bot-guard';

const ok = vi.fn(async () => new Response('ok'));
const req = (path: string, method = 'POST') => new Request(`http://localhost:3000${path}`, { method });

describe('guardBots', () => {
  test('protects exactly sign-up and sign-in by email', () => {
    expect(BOT_PROTECTED_PATHS).toEqual(['/api/auth/sign-up/email', '/api/auth/sign-in/email']);
  });

  test('a bot posting to sign-up gets 403 BOT_DETECTED and never reaches the handler', async () => {
    ok.mockClear();
    const res = await guardBots(ok, async () => true)(req('/api/auth/sign-up/email'));
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ code: 'BOT_DETECTED', message: 'Request blocked' });
    expect(ok).not.toHaveBeenCalled();
  });

  test('humans pass through', async () => {
    const res = await guardBots(ok, async () => false)(req('/api/auth/sign-in/email'));
    expect(await res.text()).toBe('ok');
  });

  test('other auth paths are not checked', async () => {
    const isBot = vi.fn(async () => true);
    const res = await guardBots(ok, isBot)(req('/api/auth/request-password-reset'));
    expect(await res.text()).toBe('ok');
    expect(isBot).not.toHaveBeenCalled();
  });
});
