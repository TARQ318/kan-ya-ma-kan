'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';

/**
 * A quiet card at the foot of the reader, never a blocking pop-up: it invites a guest who has
 * read 10 pages to sign up so their place and streak are kept. Focus moves to it once and
 * goes back where it was when it closes (button or Escape).
 */
export function SignUpNudge({ next, onClose }: { next: string; onClose: () => void }) {
  const card = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    card.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      previous?.focus?.();
    };
  }, [onClose]);

  return (
    <div
      ref={card}
      role="dialog"
      aria-labelledby="nudge-title"
      tabIndex={-1}
      className="rd-paper rd-line fixed inset-x-3 bottom-3 z-30 mx-auto max-w-md rounded-2xl border p-5 shadow-xl outline-none sm:bottom-6"
    >
      <h2 id="nudge-title" className="text-xl font-bold">
        سجّل عشان تحفظ مكانك وسلسلتك
      </h2>
      <p className="rd-muted mt-1 text-lg">قرأت ١٠ صفحات! بحساب مجاني يرجع لك مكانك من أي جهاز.</p>
      <div className="mt-4 flex items-center gap-3 text-lg">
        <Link
          href={`/auth/sign-up?next=${encodeURIComponent(next)}`}
          className="rounded-lg bg-[var(--rd-accent)] px-4 py-2 font-bold text-[var(--rd-paper)] hover:opacity-90"
        >
          أنشئ حسابك
        </Link>
        <button type="button" onClick={onClose} className="rd-accent cursor-pointer rounded-lg px-3 py-2 hover:bg-[var(--rd-line)]">
          لاحقًا
        </button>
      </div>
    </div>
  );
}
