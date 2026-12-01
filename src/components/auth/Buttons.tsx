'use client';

import { useState, type ButtonHTMLAttributes } from 'react';
import { authClient } from '@/lib/auth/client';

export function PrimaryButton({ pending, children, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { pending?: boolean }) {
  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending || undefined}
      className="w-full cursor-pointer rounded-lg bg-ochre px-4 py-2.5 text-xl font-bold text-[#FFF6E6] transition-colors hover:bg-[#7E4625] disabled:cursor-wait disabled:opacity-70"
      {...props}
    >
      {children}
    </button>
  );
}

function GoogleMark() {
  return (
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 48 48">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

export function GoogleButton({ next }: { next: string }) {
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  async function start() {
    setPending(true);
    setFailed(false);
    // On success the browser leaves for Google; errors come back to /auth/sign-in?error=…
    const { error } = await authClient.signIn.social({ provider: 'google', callbackURL: next, errorCallbackURL: '/auth/sign-in' });
    if (error) {
      setPending(false);
      setFailed(true);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={start}
        disabled={pending}
        aria-busy={pending || undefined}
        className="flex w-full cursor-pointer items-center justify-center gap-3 rounded-lg border border-[#C9A877] bg-white/70 px-4 py-2.5 text-lg font-bold text-earth transition-colors hover:bg-white disabled:cursor-wait disabled:opacity-70"
      >
        <GoogleMark />
        المتابعة بحساب Google
      </button>
      {failed ? (
        <p role="alert" className="mt-2 text-base text-[#8E2B1E]">
          تعذّر الدخول بحساب Google، جرّب مرة ثانية
        </p>
      ) : null}
    </>
  );
}

export function OrDivider() {
  return (
    <div className="my-5 flex items-center gap-3 text-earth-soft" aria-hidden="true">
      <span className="h-px flex-1 bg-[#D9C29A]" />
      أو
      <span className="h-px flex-1 bg-[#D9C29A]" />
    </div>
  );
}
