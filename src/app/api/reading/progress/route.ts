import { z } from 'zod';
import { auth } from '@/lib/auth';
import { db } from '@/lib/db/client';
import { isSameOrigin } from '@/lib/http/same-origin';
import { recordProgress } from '@/lib/reading/progress';

const bodySchema = z.object({
  slug: z.string().min(1).max(200),
  page: z.number().int(),
  counted: z.number().int(),
});

/** A signed-in reader's place and read pages, sent in batches by the reader. */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return new Response(null, { status: 403 });
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return new Response(null, { status: 401 });

  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return new Response(null, { status: 400 });

  const result = await recordProgress(db, session.user.id, body.data, new Date());
  return new Response(null, { status: result === 'ok' ? 204 : 404 });
}
