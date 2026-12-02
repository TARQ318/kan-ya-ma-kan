import { existsSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { Client } from 'pg';
import { createComingSoonBook } from './helpers/coming-soon-book';
import { insertDraftBook } from './helpers/draft-book';
import { insertReaderBook } from './helpers/reader-book';
import { EMAIL_FILE } from './helpers/mailbox';

/**
 * Each run starts with an empty mailbox. A draft book exists to prove drafts never leak,
 * a readable book exists for the reader tests, and a published book
 * with no text yet exists for the «قريبًا» tests.
 */
export default async function globalSetup() {
  await rm(EMAIL_FILE, { force: true });

  if (!process.env.DATABASE_URL && existsSync('.env.local')) process.loadEnvFile('.env.local');
  if (!process.env.DATABASE_URL) return;
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    await insertDraftBook(client);
    await insertReaderBook(client);
    await createComingSoonBook(client);
  } finally {
    await client.end();
  }
}
