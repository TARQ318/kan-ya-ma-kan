import Link from 'next/link';
import { Suspense } from 'react';
import { SignOutButton } from '@/components/auth/SignOutButton';
import { LocalProgressSync } from '@/components/reading/LocalProgressSync';
import { getSession } from '@/lib/auth/session';
import { Crenellations } from './Crenellations';
import { navLinkClass, SiteNav } from './SiteNav';

async function AccountLinks() {
  const session = await getSession();
  if (session) {
    return (
      <>
        <Link href="/my" className={navLinkClass}>
          مكتبتي
        </Link>
        <SignOutButton />
        <LocalProgressSync userId={session.user.id} />
      </>
    );
  }
  return (
    <>
      <Link href="/auth/sign-in" className={navLinkClass}>
        سجّل دخولك
      </Link>
      <Link
        href="/auth/sign-up"
        className="rounded-full border-[1.5px] border-ochre px-4 py-1 text-xl font-bold text-ochre-ink hover:bg-ochre hover:text-[#FFF6E6]"
      >
        أنشئ حسابك
      </Link>
    </>
  );
}

export function Header() {
  return (
    <header className="relative">
      <Crenellations />
      <div className="relative mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link href="/" className="text-3xl font-bold text-earth">
          كان يا ما كان
        </Link>
        <SiteNav
          account={
            <Suspense fallback={<span className="inline-block h-8 w-40" aria-hidden="true" />}>
              <AccountLinks />
            </Suspense>
          }
        />
      </div>
    </header>
  );
}
