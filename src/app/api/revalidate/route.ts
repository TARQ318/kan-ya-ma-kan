import { revalidateTag } from 'next/cache';
import { env } from '@/lib/env';
import { revalidateAccess } from '@/lib/http/revalidate';
import { LIBRARY_TAG } from '@/lib/library/cached';

/**
 * Called by scripts/books/import.ts after it writes books: every cached library and reader
 * read carries the `library` tag, so new, changed or newly approved books show at once.
 */
export async function POST(request: Request) {
  const access = revalidateAccess(request, env.REVALIDATE_SECRET);
  if (access === 'disabled') return new Response(null, { status: 404 });
  if (access === 'unauthorized') return new Response(null, { status: 401 });
  revalidateTag(LIBRARY_TAG, { expire: 0 });
  return new Response(null, { status: 204 });
}
