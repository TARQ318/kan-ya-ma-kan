import { Suspense } from 'react';
import { SignOutButton } from '@/components/auth/SignOutButton';
import { requireUser } from '@/lib/auth/session';

export const metadata = { title: 'مكتبتي · كان يا ما كان' };

async function Greeting() {
  const user = await requireUser('/my');
  return <h1 className="text-4xl font-bold">أهلًا {user.name}</h1>;
}

export default function MyLibraryPage() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 p-8">
      <Suspense fallback={<div className="h-12 w-48 animate-pulse rounded-lg bg-sand-light" aria-hidden />}>
        <Greeting />
      </Suspense>
      <p className="mt-3 text-xl text-earth-soft">مكتبتك تجهز قريبًا.</p>
      <div className="mt-8">
        <SignOutButton />
      </div>
    </main>
  );
}
