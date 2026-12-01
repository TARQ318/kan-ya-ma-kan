import { existsSync } from 'node:fs';
import { defineConfig } from 'drizzle-kit';

// Local runs read .env.local; CI passes DATABASE_URL directly.
if (!process.env.DATABASE_URL && existsSync('.env.local')) process.loadEnvFile('.env.local');

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/lib/db/schema/index.ts',
  out: './drizzle',
  dbCredentials: { url: process.env.DATABASE_URL ?? '' },
});
