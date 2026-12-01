import { NextResponse, type NextRequest } from 'next/server';
import { getSessionCookie } from 'better-auth/cookies';
import { auth } from '@/lib/auth';

function toSignIn(request: NextRequest) {
  const url = new URL('/auth/sign-in', request.url);
  url.searchParams.set('next', request.nextUrl.pathname);
  return NextResponse.redirect(url);
}

/**
 * /my: no session cookie → sign-in (the page re-checks the session).
 * /admin: the role is checked here, before any HTML is sent, so non-admins get a real 404
 * (a check inside the page runs after the streamed shell has already sent status 200).
 * The admin page still calls requireAdmin as a second line of defence.
 */
export async function proxy(request: NextRequest) {
  if (!getSessionCookie(request)) return toSignIn(request);
  if (!request.nextUrl.pathname.startsWith('/admin')) return NextResponse.next();

  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return toSignIn(request);
  if ((session.user as { role?: string }).role !== 'admin') {
    return NextResponse.rewrite(new URL('/_admin-not-found', request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ['/my', '/my/:path*', '/admin', '/admin/:path*'],
};
