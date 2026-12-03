import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { APIError, createAuthMiddleware, getSessionFromCtx } from 'better-auth/api';
import { nextCookies } from 'better-auth/next-js';
import { and, eq } from 'drizzle-orm';
import type { Db } from '@/lib/db/client';
import * as schema from '@/lib/db/schema';
import type { EmailSender } from '@/lib/email/sender';
import { existingAccountEmail, resetPasswordEmail, verificationEmail } from '@/lib/email/templates';
import { nameSchema } from './input';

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

async function hasPassword(db: Db, userId: string) {
  const [row] = await db
    .select({ id: schema.account.id })
    .from(schema.account)
    .where(and(eq(schema.account.userId, userId), eq(schema.account.providerId, 'credential')))
    .limit(1);
  return !!row;
}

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
    // Google signs in (and links to an account with the same email) only when Google itself says the
    // email is verified; it is not a trusted provider that skips that check.
    socialProviders: deps.google
      ? { google: { clientId: deps.google.clientId, clientSecret: deps.google.clientSecret, requireEmailVerification: true } }
      : {},
    account: { accountLinking: { enabled: true } },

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
        // Anyone can ask for a link again; it sends email, so it gets the same budget as a reset.
        '/send-verification-email': { window: 600, max: 3 },
        // Takes the password, so it gets the same guard as sign-in.
        '/delete-user': { window: 60, max: 5 },
      },
    },

    user: {
      // From «الإعدادات». Rows that belong to the user (sessions, accounts, reading data) cascade in the database.
      deleteUser: { enabled: true },
      additionalFields: {
        role: { type: 'string', required: false, defaultValue: 'user', input: false },
      },
    },

    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        const body = ctx.body as { email?: unknown; name?: unknown; password?: unknown } | undefined;
        if (ctx.path === '/update-user' && body?.name !== undefined) {
          const name = nameSchema.safeParse(body.name);
          if (!name.success) throw new APIError('BAD_REQUEST', { code: 'INVALID_NAME', message: 'Invalid name' });
          return { context: { body: { ...body, name: name.data } } };
        }
        // Better Auth lets a fresh session delete without a password; an account that has one must type it.
        if (ctx.path === '/delete-user' && !body?.password) {
          const session = await getSessionFromCtx(ctx);
          if (session && (await hasPassword(db, session.user.id))) {
            throw new APIError('BAD_REQUEST', { code: 'PASSWORD_REQUIRED', message: 'Password required' });
          }
          return;
        }
        if (!EMAIL_PATHS.has(ctx.path)) return;
        // The API is public: hold direct calls to the same name rules as the form (names appear in our emails).
        if (ctx.path === '/sign-up/email' && !nameSchema.safeParse(body?.name).success) {
          throw new APIError('BAD_REQUEST', { code: 'INVALID_NAME', message: 'Invalid name' });
        }
        if (typeof body?.email !== 'string') return;
        const normalized = normalizeEmail(body.email);
        // An address is owned by whoever verifies it, not by whoever typed it first: a new sign-up
        // replaces an account that was never verified (its password, sessions and links go with it).
        if (ctx.path === '/sign-up/email') {
          await db.delete(schema.user).where(and(eq(schema.user.email, normalized), eq(schema.user.emailVerified, false)));
        }

        return { context: { body: { ...body, email: normalized } } };
      }),
    },

    // OAuth errors (e.g. cancelled Google consent) land on our Arabic sign-in page, not the built-in English one.
    onAPIError: { errorURL: '/auth/sign-in' },

    plugins: [nextCookies()],
  });
}
