import { timingSafeEqual } from 'node:crypto';

/**
 * Who may refresh the library cache: the book import script, holding REVALIDATE_SECRET as a
 * bearer token. Without a secret configured the endpoint behaves as if it did not exist.
 */
export function revalidateAccess(request: Request, secret: string | undefined): 'ok' | 'unauthorized' | 'disabled' {
  if (!secret) return 'disabled';
  const given = Buffer.from(request.headers.get('authorization') ?? '');
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected) ? 'ok' : 'unauthorized';
}
