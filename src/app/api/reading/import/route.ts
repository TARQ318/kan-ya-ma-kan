import { auth } from '@/lib/auth';
import { db } from '@/lib/db/client';
import { isSameOrigin } from '@/lib/http/same-origin';
import { guestImportSchema, importGuestProgress } from '@/lib/reading/import';

/** What a guest read in this browser, sent once after they sign in or sign up. */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return new Response(null, { status: 403 });
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return new Response(null, { status: 401 });

  const now = new Date();
  const body = guestImportSchema(now).safeParse(await request.json().catch(() => null));
  if (!body.success) return new Response(null, { status: 400 });

  await importGuestProgress(db, session.user.id, body.data, now);
  return new Response(null, { status: 204 });
}
