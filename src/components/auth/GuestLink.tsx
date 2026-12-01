'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { guestDestination } from '@/lib/auth/input';

/** Spec §6: reading needs no account, so the auth pages always offer a way past them. */
export function GuestLink() {
  const href = guestDestination(useSearchParams().get('next'));
  return <GuestLinkView href={href} />;
}

/** Server-rendered fallback (before the URL is read): straight to the sections. */
export function GuestLinkView({ href = '/sections' }: { href?: string }) {
  return (
    <div className="mt-6 flex flex-col items-center gap-2 border-t border-[#D9C29A] pt-6">
      <Link
        href={href}
        className="rounded-full border-[1.5px] border-earth-soft px-6 py-2 text-lg font-bold text-earth hover:border-earth hover:bg-sand-light"
      >
        تابع كزائر
      </Link>
      <p className="text-base text-earth-soft">تقدر تتصفح وتقرأ بدون حساب</p>
    </div>
  );
}
