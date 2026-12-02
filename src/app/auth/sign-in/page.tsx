import { Suspense } from 'react';
import Link from 'next/link';
import { AuthCard } from '@/components/auth/AuthCard';
import { GuestLink, GuestLinkView } from '@/components/auth/GuestLink';
import { SignInForm } from './SignInForm';

export const metadata = { title: 'سجّل دخولك · كان يا ما كان' };

export default function SignInPage() {
  return (
    <AuthCard
      title="سجّل دخولك"
      footer={
        <>
          ما عندك حساب؟{' '}
          <Link href="/auth/sign-up" className="font-bold text-ochre-ink underline underline-offset-4">
            أنشئ حسابك
          </Link>
          <Suspense fallback={<GuestLinkView />}>
            <GuestLink />
          </Suspense>
        </>
      }
    >
      <Suspense>
        <SignInForm />
      </Suspense>
    </AuthCard>
  );
}
