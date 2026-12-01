/** Runs once when a Next.js server starts, before it serves requests. */
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  const { parseEnv } = await import('@/lib/env');
  parseEnv(process.env); // throws "Invalid environment: <KEY>: …" so a misconfigured server never starts
}
