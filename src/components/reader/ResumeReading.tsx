'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useSyncExternalStore } from 'react';
import { loadLocal } from '@/lib/reading/local-store';

const noSubscribe = () => () => {};

/** Opens a book where this browser left it (page 1 the first time). */
export function ResumeReading({ slug, pageCount }: { slug: string; pageCount: number }) {
  const router = useRouter();
  const saved = useSyncExternalStore(
    noSubscribe,
    () => Math.min(Math.max(loadLocal().books[slug]?.page ?? 1, 1), pageCount),
    () => null,
  );

  useEffect(() => {
    if (saved !== null) router.replace(`/read/${slug}/${saved}`);
  }, [router, slug, saved]);

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center text-xl">
      <p role="status">{saved && saved > 1 ? `نكمّل من الصفحة ${saved}…` : 'نفتح الكتاب…'}</p>
      <noscript>
        <Link href={`/read/${slug}/1`} className="rd-accent underline underline-offset-4">
          ابدأ من الصفحة الأولى
        </Link>
      </noscript>
    </main>
  );
}
