import { existsSync } from 'node:fs';
import { Client } from 'pg';
import { E2E_EMAIL_DOMAIN } from './fixtures';
import { deleteComingSoonBook } from './helpers/coming-soon-book';
import { deleteDraftBook } from './helpers/draft-book';
import { deleteReaderBook } from './helpers/reader-book';

/** Removes every account the e2e run created (cascades to sessions, accounts and reading data), their rate-limit rows, and the test books. */
export default async function globalTeardown() {
  if (!process.env.DATABASE_URL && existsSync('.env.local')) process.loadEnvFile('.env.local');
  if (!process.env.DATABASE_URL) return;
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    await client.query(`delete from "user" where email like $1`, [`%@${E2E_EMAIL_DOMAIN}`]);
    await client.query(`delete from verification where identifier like $1`, [`%@${E2E_EMAIL_DOMAIN}%`]);
    await client.query(`delete from rate_limit where key like '10.%' or key like $1`, [`mail:to:%@${E2E_EMAIL_DOMAIN}`]);
    await deleteDraftBook(client);
    await deleteReaderBook(client);
    await deleteComingSoonBook(client);
    // admin.spec.ts deletes its own; this catches any a timed-out test left behind.
    await client.query(`delete from books where slug like 'e2e-admin-book-%'`);
  } finally {
    await client.end();
  }
}
