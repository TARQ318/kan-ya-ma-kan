import 'server-only';
import { db } from '@/lib/db/client';
import { env } from '@/lib/env';
import { createFileSender, createMemorySender, createResendSender, createThrottledSender, type EmailSender } from '@/lib/email/sender';
import { createAuth } from './server';

/** Resend's free plan allows 100 emails a day; stop a little below it. */
const RESEND_DAILY_CAP = 90;
const PER_RECIPIENT_PER_HOUR = 5;

function emailSender(): EmailSender {
  if (env.EMAIL_TRANSPORT === 'resend') {
    const resend = createResendSender(env.RESEND_API_KEY!, env.EMAIL_FROM);
    return createThrottledSender(resend, db, { perRecipient: PER_RECIPIENT_PER_HOUR, perDay: RESEND_DAILY_CAP });
  }
  const local = env.EMAIL_TRANSPORT === 'file' ? createFileSender(env.EMAIL_FILE) : createMemorySender();
  return createThrottledSender(local, db, { perRecipient: PER_RECIPIENT_PER_HOUR, perDay: Number.MAX_SAFE_INTEGER });
}

/** The app's Better Auth instance, built from validated env. */
export const auth = createAuth({
  db,
  email: emailSender(),
  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,
  google: { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET },
});
