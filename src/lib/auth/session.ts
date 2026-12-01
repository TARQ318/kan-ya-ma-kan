import 'server-only';
import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { auth } from './index';

export type SessionUser = { id: string; name: string; email: string; role: 'user' | 'admin' };

export async function getSession(): Promise<{ user: SessionUser } | null> {
  const result = await auth.api.getSession({ headers: await headers() });
  if (!result) return null;
  const { id, name, email, role } = result.user as typeof result.user & { role?: string };
  return { user: { id, name, email, role: role === 'admin' ? 'admin' : 'user' } };
}

/** Signed-in user, or a redirect to sign-in that returns to `path`. */
export async function requireUser(path: string): Promise<SessionUser> {
  const session = await getSession();
  if (!session) redirect(`/auth/sign-in?next=${encodeURIComponent(path)}`);
  return session.user;
}

/** Admins only. Anyone else gets a 404, so the page's existence isn't revealed. */
export async function requireAdmin(path: string): Promise<SessionUser> {
  const user = await requireUser(path);
  if (user.role !== 'admin') notFound();
  return user;
}
