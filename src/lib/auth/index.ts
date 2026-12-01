import 'server-only';
import { db } from '@/lib/db/client';
import { env } from '@/lib/env';
import { createFileSender, createMemorySender, createResendSender, type EmailSender } from '@/lib/email/sender';
import { createAuth } from './server';

function emailSender(): EmailSender {
  if (env.EMAIL_TRANSPORT === 'resend') return createResendSender(env.RESEND_API_KEY!, env.EMAIL_FROM);
  if (env.EMAIL_TRANSPORT === 'file') return createFileSender(env.EMAIL_FILE);
  return createMemorySender();
}

/** The app's Better Auth instance, built from validated env. */
export const auth = createAuth({
  db,
  email: emailSender(),
  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,
  google: { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET },
});
