import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { createAuthMiddleware } from 'better-auth/api';
import { nextCookies } from 'better-auth/next-js';
import { eq } from 'drizzle-orm';
import type { Db } from '@/lib/db/client';
import * as schema from '@/lib/db/schema';
import type { EmailSender } from '@/lib/email/sender';
import { existingAccountEmail, resetPasswordEmail, verificationEmail } from '@/lib/email/templates';

export type AuthDeps = {
  db: Db;
  email: EmailSender;
  baseURL: string;
  secret: string;
  google?: { clientId: string; clientSecret: string };
};

const DAY = 60 * 60 * 24;
const EMAIL_PATHS = new Set(['/sign-in/email', '/sign-up/email', '/request-password-reset', '/send-verification-email']);

export const normalizeEmail = (email: string) => email.trim().toLowerCase();

export function createAuth(deps: AuthDeps) {
  const { db, email } = deps;

  return betterAuth({
    baseURL: deps.baseURL,
    secret: deps.secret,
    database: drizzleAdapter(db, { provider: 'pg', schema }),

    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      minPasswordLength: 8,
      revokeSessionsOnPasswordReset: true,
      resetPasswordTokenExpiresIn: 60 * 60,
      sendResetPassword: async ({ user, url }) => {
        await email.send(resetPasswordEmail(user.email, user.name, url));
      },
      // Sign-up answers a repeat email with the same generic reply (no account enumeration); tell the owner instead.
      onExistingUserSignUp: async ({ user }) => {
        const accounts = await db
          .select({ providerId: schema.account.providerId })
          .from(schema.account)
          .where(eq(schema.account.userId, user.id));
        const providers = new Set(accounts.map((a) => a.providerId));
        const usesGoogle = providers.has('google') && !providers.has('credential');
        await email.send(existingAccountEmail(user.email, user.name, `${deps.baseURL}/auth/sign-in`, usesGoogle));
      },
    },
    emailVerification: {
      sendOnSignUp: true,
      autoSignInAfterVerification: true,
      expiresIn: 60 * 60,
      sendVerificationEmail: async ({ user, url }) => {
        await email.send(verificationEmail(user.email, user.name, url));
      },
    },
    socialProviders: deps.google ? { google: { clientId: deps.google.clientId, clientSecret: deps.google.clientSecret } } : {},
    account: { accountLinking: { enabled: true, trustedProviders: ['google'] } },

    session: { expiresIn: 30 * DAY, updateAge: DAY },

    rateLimit: {
      enabled: true,
      storage: 'database',
      window: 60,
      max: 60,
      customRules: {
        '/sign-in/email': { window: 60, max: 5 },
        '/sign-up/email': { window: 60, max: 3 },
        '/request-password-reset': { window: 600, max: 3 },
      },
    },

    user: {
      additionalFields: {
        role: { type: 'string', required: false, defaultValue: 'user', input: false },
      },
    },

    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        if (!EMAIL_PATHS.has(ctx.path)) return;
        const body = ctx.body as { email?: unknown } | undefined;
        if (typeof body?.email !== 'string') return;
        const normalized = normalizeEmail(body.email);

        return { context: { body: { ...body, email: normalized } } };
      }),
    },

    plugins: [nextCookies()],
  });
}
