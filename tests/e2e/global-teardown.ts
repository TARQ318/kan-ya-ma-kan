import { existsSync } from 'node:fs';
import { Client } from 'pg';
import { E2E_EMAIL_DOMAIN } from './fixtures';
import { deleteDraftBook } from './helpers/draft-book';

/** Removes every account the e2e run created (cascades to sessions, accounts and reading data), their rate-limit rows, and the draft book. */
export default async function globalTeardown() {
  if (!process.env.DATABASE_URL && existsSync('.env.local')) process.loadEnvFile('.env.local');
  if (!process.env.DATABASE_URL) return;
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    await client.query(`delete from "user" where email like $1`, [`%@${E2E_EMAIL_DOMAIN}`]);
    await client.query(`delete from verification where identifier like $1`, [`%@${E2E_EMAIL_DOMAIN}%`]);
    await client.query(`delete from rate_limit where key like '10.%'`);
    await deleteDraftBook(client);
  } finally {
    await client.end();
  }
}
