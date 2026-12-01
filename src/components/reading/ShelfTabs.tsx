'use client';

import Link from 'next/link';
import { useRef, useState, type KeyboardEvent } from 'react';
import { BookGrid } from '@/components/books/BookGrid';
import type { BookCardData } from '@/lib/library/queries';
import type { ShelfName } from '@/lib/reading/library';

const TABS: { shelf: ShelfName; label: string; empty: string }[] = [
  { shelf: 'reading', label: 'أقرأه الآن', empty: 'ما فيه كتاب تقرأه الحين.' },
  { shelf: 'finished', label: 'قرأته', empty: 'لسه ما خلصت كتاب. أول كتاب تخلصه يطلع هنا.' },
  { shelf: 'want', label: 'أريد قراءته', empty: 'اضغط «أريد قراءته» في صفحة أي كتاب يعجبك.' },
  { shelf: 'favorite', label: 'المفضلة', empty: 'اضغط «المفضلة» في صفحة أي كتاب تحبه.' },
];

/** The four shelves as tabs (arrow keys move between them, right-to-left). */
export function ShelfTabs({ shelves }: { shelves: Record<ShelfName, BookCardData[]> }) {
  const [active, setActive] = useState<ShelfName>('reading');
  const refs = useRef<Partial<Record<ShelfName, HTMLButtonElement | null>>>({});

  const onKey = (e: KeyboardEvent, i: number) => {
    const step = e.key === 'ArrowLeft' ? 1 : e.key === 'ArrowRight' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = TABS[(i + step + TABS.length) % TABS.length].shelf;
    setActive(next);
    refs.current[next]?.focus();
  };

  const tab = TABS.find((t) => t.shelf === active)!;
  const books = shelves[active];

  return (
    <section aria-labelledby="shelves-title">
      <h2 id="shelves-title" className="mb-4 text-2xl font-bold">
        رفوفي
      </h2>
      <div role="tablist" aria-labelledby="shelves-title" className="flex gap-1 overflow-x-auto border-b-2 border-sand">
        {TABS.map((t, i) => (
          <button
            key={t.shelf}
            ref={(el) => {
              refs.current[t.shelf] = el;
            }}
            type="button"
            role="tab"
            id={`tab-${t.shelf}`}
            aria-selected={active === t.shelf}
            aria-controls={`panel-${t.shelf}`}
            tabIndex={active === t.shelf ? 0 : -1}
            onClick={() => setActive(t.shelf)}
            onKeyDown={(e) => onKey(e, i)}
            className="-mb-0.5 shrink-0 cursor-pointer border-b-2 border-transparent px-4 py-2 text-lg whitespace-nowrap text-earth-soft hover:text-earth aria-selected:border-ochre aria-selected:font-bold aria-selected:text-ochre-ink"
          >
            {t.label} <span className="text-base">({shelves[t.shelf].length})</span>
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`panel-${active}`} aria-labelledby={`tab-${active}`} tabIndex={0} className="pt-6">
        {books.length ? (
          <BookGrid books={books} />
        ) : (
          <p className="text-lg text-earth-soft">
            {tab.empty}{' '}
            <Link href="/sections" className="font-bold text-ochre-ink underline underline-offset-4">
              تصفّح الأقسام
            </Link>
          </p>
        )}
      </div>
    </section>
  );
}
