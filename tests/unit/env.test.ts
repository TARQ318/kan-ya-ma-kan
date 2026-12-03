import { describe, expect, test } from 'vitest';
import { parseEnv } from '@/lib/env';

const valid = {
  DATABASE_URL: 'postgres://u:p@localhost:5432/kymk',
  BETTER_AUTH_SECRET: 'x'.repeat(32),
  BETTER_AUTH_URL: 'http://localhost:3000',
  GOOGLE_CLIENT_ID: 'gid',
  GOOGLE_CLIENT_SECRET: 'gsecret',
  RESEND_API_KEY: 're_123',
  EMAIL_FROM: 'كان يا ما كان <no-reply@example.com>',
  NODE_ENV: 'development',
};

function without(key: keyof typeof valid): Record<string, string> {
  const copy: Record<string, string> = { ...valid };
  delete copy[key];
  return copy;
}

describe('parseEnv', () => {
  test('returns all keys and defaults EMAIL_TRANSPORT to resend', () => {
    const env = parseEnv(valid);
    expect(env.DATABASE_URL).toBe(valid.DATABASE_URL);
    expect(env.EMAIL_TRANSPORT).toBe('resend');
  });

  test('names DATABASE_URL when it is missing', () => {
    expect(() => parseEnv(without('DATABASE_URL'))).toThrow(/DATABASE_URL/);
  });

  test('rejects a BETTER_AUTH_SECRET shorter than 32 characters', () => {
    expect(() => parseEnv({ ...valid, BETTER_AUTH_SECRET: 'short' })).toThrow(/BETTER_AUTH_SECRET/);
  });

  test('requires RESEND_API_KEY when sending through Resend', () => {
    expect(() => parseEnv({ ...without('RESEND_API_KEY'), EMAIL_TRANSPORT: 'resend' })).toThrow(/RESEND_API_KEY/);
  });

  test('the live deployment must be served over https (cookies and same-origin checks rely on it)', () => {
    expect(() => parseEnv({ ...valid, VERCEL_ENV: 'production', BETTER_AUTH_URL: 'http://kanyamakan.example' })).toThrow(/BETTER_AUTH_URL/);
    expect(parseEnv({ ...valid, VERCEL_ENV: 'production', BETTER_AUTH_URL: 'https://kanyamakan.example' }).BETTER_AUTH_URL).toBe('https://kanyamakan.example');
  });

  test('refuses the memory email transport on the live Vercel deployment', () => {
    expect(() => parseEnv({ ...valid, VERCEL_ENV: 'production', EMAIL_TRANSPORT: 'memory' })).toThrow(/EMAIL_TRANSPORT/);
  });

  test('allows the memory transport for a local production build (e2e tests)', () => {
    expect(parseEnv({ ...valid, NODE_ENV: 'production', EMAIL_TRANSPORT: 'memory' }).EMAIL_TRANSPORT).toBe('memory');
  });

  test('allows the file transport locally and refuses it on the live deployment', () => {
    expect(parseEnv({ ...valid, EMAIL_TRANSPORT: 'file' }).EMAIL_TRANSPORT).toBe('file');
    expect(() => parseEnv({ ...valid, VERCEL_ENV: 'production', EMAIL_TRANSPORT: 'file' })).toThrow(/EMAIL_TRANSPORT/);
  });
});
