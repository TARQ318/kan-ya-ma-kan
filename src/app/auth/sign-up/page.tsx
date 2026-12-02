import { Suspense } from 'react';
import Link from 'next/link';
import { AuthCard } from '@/components/auth/AuthCard';
import { GuestLink, GuestLinkView } from '@/components/auth/GuestLink';
import { SignUpForm } from './SignUpForm';

export const metadata = { title: 'أنشئ حسابك · كان يا ما كان' };

export default function SignUpPage() {
  return (
    <AuthCard
      title="أنشئ حسابك"
      footer={
        <>
          عندك حساب؟{' '}
          <Link href="/auth/sign-in" className="font-bold text-ochre-ink underline underline-offset-4">
            سجّل دخولك
          </Link>
          <Suspense fallback={<GuestLinkView />}>
            <GuestLink />
          </Suspense>
        </>
      }
    >
      <Suspense>
        <SignUpForm />
      </Suspense>
    </AuthCard>
  );
}
