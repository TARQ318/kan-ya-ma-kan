import { NextResponse, type NextRequest } from 'next/server';
import { getSessionCookie } from 'better-auth/cookies';

/**
 * Fast path only: no session cookie → straight to sign-in. The real check
 * (`requireUser` / `requireAdmin`) runs inside each protected page.
 */
export function proxy(request: NextRequest) {
  if (getSessionCookie(request)) return NextResponse.next();
  const url = new URL('/auth/sign-in', request.url);
  url.searchParams.set('next', request.nextUrl.pathname);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ['/my', '/my/:path*', '/admin', '/admin/:path*'],
};
