import { env } from '@/lib/env';

/**
 * True only when a state-changing request comes from this site's own pages: browsers always
 * send Origin on POST, and another site can't fake it (protects against CSRF).
 */
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get('origin');
  return origin !== null && origin === new URL(env.BETTER_AUTH_URL).origin;
}
