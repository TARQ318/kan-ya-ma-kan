import { rm } from 'node:fs/promises';
import { EMAIL_FILE } from './helpers/mailbox';

/** Each run starts with an empty mailbox. */
export default async function globalSetup() {
  await rm(EMAIL_FILE, { force: true });
}
