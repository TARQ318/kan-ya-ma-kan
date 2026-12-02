import { existsSync } from 'node:fs';
import path from 'node:path';
import { defineConfig, devices } from '@playwright/test';

// Its own port, never 3000, so tests can't attach to a dev server the owner is using.
const PORT = 3100;
const BASE_URL = `http://localhost:${PORT}`;

// Local runs read the database URL and secret from .env.local; CI passes them as env vars.
if (!process.env.DATABASE_URL && existsSync('.env.local')) process.loadEnvFile('.env.local');

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['html', { open: 'never' }], ['list']] : 'list',
  // Signed-in pages stream from Neon (Ohio); from Saudi Arabia, a first load under 6 parallel workers can pass 5 s.
  expect: { timeout: 10_000 },
  globalSetup: './tests/e2e/global-setup.ts',
  globalTeardown: './tests/e2e/global-teardown.ts',
  use: {
    baseURL: BASE_URL,
    trace: 'retain-on-failure',
    // Start every test as a returning visitor, so the first-visit intro doesn't cover the page.
    // tests/e2e/intro.spec.ts clears this to test the intro itself.
    storageState: {
      cookies: [],
      origins: [{ origin: BASE_URL, localStorage: [{ name: 'kymk:intro-seen', value: '1' }] }],
    },
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Desktop Chrome'], viewport: { width: 375, height: 812 } } },
  ],
  webServer: {
    command: `npm run build && npx next start -p ${PORT}`,
    port: PORT,
    reuseExistingServer: false,
    timeout: 240_000,
    // Test-only values; DATABASE_URL and the secret come from .env.local or CI.
    env: {
      DATABASE_URL: process.env.DATABASE_URL ?? 'postgres://postgres:postgres@localhost:5432/kymk_test',
      BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET ?? 'e2e-only-secret-not-used-anywhere-else-000',
      BETTER_AUTH_URL: BASE_URL,
      GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID ?? 'e2e-google-id',
      GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET ?? 'e2e-google-secret',
      EMAIL_TRANSPORT: 'file',
      EMAIL_FILE: path.resolve('.e2e/emails.jsonl'),
      EMAIL_FROM: 'كان يا ما كان <test@example.com>',
    },
  },
});
