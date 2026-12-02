'use client';

import Link from 'next/link';
import { useEffect, useSyncExternalStore } from 'react';
import {
  applyPrefs,
  currentPrefs,
  DEFAULT_PREFS,
  READER_PREFS_EVENT,
  storedPrefs,
  type ReaderPrefs,
  type ReaderSize,
} from './reader-prefs';

type Chapter = { position: number; title: string; firstPage: number };

const SIZES: { size: ReaderSize; label: string; className: string }[] = [
  { size: 's', label: 'خط صغير', className: 'text-sm' },
  { size: 'm', label: 'خط متوسط', className: 'text-base' },
  { size: 'l', label: 'خط كبير', className: 'text-xl' },
];

const subscribe = (onChange: () => void) => {
  window.addEventListener(READER_PREFS_EVENT, onChange);
  return () => window.removeEventListener(READER_PREFS_EVENT, onChange);
};

// Snapshots must be stable between calls, so compare by value.
let lastPrefs: ReaderPrefs = DEFAULT_PREFS;
function snapshot(): ReaderPrefs {
  const next = currentPrefs();
  if (next.theme !== lastPrefs.theme || next.size !== lastPrefs.size) lastPrefs = next;
  return lastPrefs;
}

const button = 'flex h-9 min-w-9 cursor-pointer items-center justify-center rounded-lg px-2 hover:bg-[var(--rd-line)]';

/** Chapters, font size and night mode: the only controls the reader shows. */
export function ReaderControls({ slug, toc, currentChapter }: { slug: string; toc: Chapter[]; currentChapter: number }) {
  const prefs = useSyncExternalStore(subscribe, snapshot, () => DEFAULT_PREFS);

  // Arriving by client navigation skips the <head> script: apply saved preferences now.
  useEffect(() => {
    applyPrefs(storedPrefs(), false);
  }, []);

  const set = (change: Partial<ReaderPrefs>) => applyPrefs({ ...prefs, ...change });

  return (
    <div className="flex items-center gap-1">
      <details className="relative">
        <summary className={`${button} list-none text-base [&::-webkit-details-marker]:hidden`}>الفصول</summary>
        <nav
          aria-label="الفصول"
          className="rd-paper rd-line absolute end-0 top-full z-20 mt-2 max-h-[60dvh] w-72 overflow-y-auto rounded-xl border p-2 shadow-lg"
        >
          <ol>
            {toc.map((c) => (
              <li key={c.position}>
                <Link
                  href={`/read/${slug}/${c.firstPage}`}
                  aria-current={c.position === currentChapter ? 'true' : undefined}
                  className="block rounded-lg px-3 py-2 text-lg hover:bg-[var(--rd-line)] aria-[current]:font-bold"
                >
                  {c.title}
                </Link>
              </li>
            ))}
          </ol>
        </nav>
      </details>

      <details className="relative">
        <summary aria-label="حجم الخط" className={`${button} list-none text-lg font-bold [&::-webkit-details-marker]:hidden`}>
          أ<span className="text-xs">أ</span>
        </summary>
        <div
          role="group"
          aria-label="حجم الخط"
          className="rd-paper rd-line absolute end-0 top-full z-20 mt-2 flex gap-1 rounded-xl border p-2 shadow-lg"
        >
          {SIZES.map((s) => (
            <button
              key={s.size}
              type="button"
              aria-label={s.label}
              aria-pressed={prefs.size === s.size}
              onClick={() => set({ size: s.size })}
              className={`${button} ${s.className} min-w-11 font-bold aria-pressed:bg-[var(--rd-line)]`}
            >
              أ
            </button>
          ))}
        </div>
      </details>

      <button
        type="button"
        aria-label="الوضع الليلي"
        aria-pressed={prefs.theme === 'night'}
        onClick={() => set({ theme: prefs.theme === 'night' ? 'day' : 'night' })}
        className={`${button} aria-pressed:bg-[var(--rd-line)]`}
      >
        <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" strokeLinejoin="round" />
        </svg>
      </button>
    </div>
  );
}
