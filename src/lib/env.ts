import { z } from 'zod';

const schema = z
  .object({
    DATABASE_URL: z.string().url(),
    BETTER_AUTH_SECRET: z.string().min(32, 'must be at least 32 characters'),
    BETTER_AUTH_URL: z.string().url(),
    GOOGLE_CLIENT_ID: z.string().min(1),
    GOOGLE_CLIENT_SECRET: z.string().min(1),
    RESEND_API_KEY: z.string().min(1).optional(),
    EMAIL_FROM: z.string().min(1),
    EMAIL_TRANSPORT: z.enum(['resend', 'memory', 'file']).default('resend'),
    /** Where the 'file' transport writes (e2e tests read it). */
    EMAIL_FILE: z.string().default('.e2e/emails.jsonl'),
    /** Lets the book import script refresh the library cache (POST /api/revalidate). */
    REVALIDATE_SECRET: z.string().min(32, 'must be at least 32 characters').optional(),
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    VERCEL_ENV: z.enum(['development', 'preview', 'production']).optional(),
  })
  .superRefine((env, ctx) => {
    if (env.EMAIL_TRANSPORT === 'resend' && !env.RESEND_API_KEY) {
      ctx.addIssue({ code: 'custom', path: ['RESEND_API_KEY'], message: 'required when EMAIL_TRANSPORT is resend' });
    }
    // The live site must send real email. A local `next start` (NODE_ENV=production) used by e2e tests may not.
    if (env.VERCEL_ENV === 'production' && env.EMAIL_TRANSPORT !== 'resend') {
      ctx.addIssue({ code: 'custom', path: ['EMAIL_TRANSPORT'], message: 'must be resend on the production deployment' });
    }
    // Secure cookies and the same-origin checks follow this URL's scheme.
    if (env.VERCEL_ENV === 'production' && !env.BETTER_AUTH_URL.startsWith('https://')) {
      ctx.addIssue({ code: 'custom', path: ['BETTER_AUTH_URL'], message: 'must be https on the production deployment' });
    }
  });

export type Env = z.infer<typeof schema>;

export function parseEnv(source: Record<string, string | undefined>): Env {
  const result = schema.safeParse(source);
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment: ${details}`);
  }
  return result.data;
}

let cached: Env | undefined;

/** Parsed on first property access; `src/instrumentation.ts` touches it at server start so a bad env fails fast. */
export const env: Env = new Proxy({} as Env, {
  get(_target, key) {
    cached ??= parseEnv(process.env);
    return cached[key as keyof Env];
  },
});
