import { Suspense } from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AuthCard } from '@/components/auth/AuthCard';
import { LinkError, SuccessNotice } from '@/components/auth/Notices';
import { safeNext } from '@/lib/auth/input';
import { getSession } from '@/lib/auth/session';

export const metadata = { title: 'تأكيد الإيميل · كان يا ما كان' };

type Search = Promise<{ error?: string; next?: string }>;

/** Where verification links land: errors get a way forward; success goes on to `next`. */
async function Outcome({ searchParams }: { searchParams: Search }) {
  const { error, next } = await searchParams;
  if (error) {
    return (
      <AuthCard title="تأكيد الإيميل">
        <LinkError retryHref="/auth/check-email" />
      </AuthCard>
    );
  }
  if (await getSession()) redirect(safeNext(next));
  return (
    <AuthCard title="تأكيد الإيميل">
      <SuccessNotice message="إيميلك مؤكَّد" />
      <Link href={`/auth/sign-in?next=${encodeURIComponent(safeNext(next))}`} className="text-xl font-bold text-ochre-ink underline underline-offset-4">
        سجّل دخولك
      </Link>
    </AuthCard>
  );
}

export default function VerifiedPage({ searchParams }: { searchParams: Search }) {
  return (
    <Suspense>
      <Outcome searchParams={searchParams} />
    </Suspense>
  );
}
