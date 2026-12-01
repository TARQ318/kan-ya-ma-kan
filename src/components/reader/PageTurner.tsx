'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, type ReactNode } from 'react';

/**
 * Turns pages without buttons: ArrowLeft is next and ArrowRight is previous (Arabic books
 * open right-to-left), and on touch screens a tap on the left third of the page goes
 * forward, the right third back. Text selection, links and controls are left alone.
 */
export function PageTurner({ prevHref, nextHref, children }: { prevHref?: string; nextHref?: string; children: ReactNode }) {
  const router = useRouter();
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    if (nextHref) router.prefetch(nextHref);
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest('input, textarea, select, [contenteditable="true"], details[open]')) return;
      if (e.key === 'ArrowLeft' && nextHref) router.push(nextHref);
      if (e.key === 'ArrowRight' && prevHref) router.push(prevHref);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [router, prevHref, nextHref]);

  return (
    <article
      ref={ref}
      className="rd-sheet"
      onPointerUp={(e) => {
        if (e.pointerType !== 'touch' || !ref.current) return;
        if ((e.target as HTMLElement).closest('a, button')) return;
        if (window.getSelection()?.toString()) return;
        const rect = ref.current.getBoundingClientRect();
        const x = e.clientX - rect.left;
        if (x < rect.width / 3 && nextHref) router.push(nextHref);
        else if (x > (rect.width * 2) / 3 && prevHref) router.push(prevHref);
      }}
    >
      {children}
    </article>
  );
}
