import { existsSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { Client } from 'pg';
import { insertDraftBook } from './helpers/draft-book';
import { EMAIL_FILE } from './helpers/mailbox';

/** Each run starts with an empty mailbox, and a draft book exists to prove drafts never leak. */
export default async function globalSetup() {
  await rm(EMAIL_FILE, { force: true });

  if (!process.env.DATABASE_URL && existsSync('.env.local')) process.loadEnvFile('.env.local');
  if (!process.env.DATABASE_URL) return;
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    await insertDraftBook(client);
  } finally {
    await client.end();
  }
}
