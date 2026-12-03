'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { authClient } from '@/lib/auth/client';
import { clearLocal } from '@/lib/reading/local-store';

export function SignOutButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function signOut() {
    setPending(true);
    await authClient.signOut();
    // Guest reading left in this browser belongs to whoever just signed out (security audit run-1).
    clearLocal();
    router.push('/');
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={signOut}
      disabled={pending}
      className="cursor-pointer rounded-lg border border-ochre px-4 py-2 text-lg font-bold text-ochre-ink hover:bg-sand-light disabled:opacity-60"
    >
      سجّل خروجك
    </button>
  );
}
