import { and, eq } from 'drizzle-orm';
import { notFound, redirect } from 'next/navigation';
import { Suspense } from 'react';
import { ResumeReading } from '@/components/reader/ResumeReading';
import { getSession } from '@/lib/auth/session';
import { db } from '@/lib/db/client';
import { readingProgress } from '@/lib/db/schema';
import { cachedReadableBook } from '@/lib/reading/cached';

export const metadata = { robots: { index: false } };

/** /read/<slug> opens the book where this reader left it: from the account, or this browser. */
export default function OpenBook({ params }: PageProps<'/read/[slug]'>) {
  return (
    <Suspense fallback={null}>
      <Open params={params} />
    </Suspense>
  );
}

async function Open({ params }: Pick<PageProps<'/read/[slug]'>, 'params'>) {
  const { slug } = await params;
  const book = await cachedReadableBook(slug);
  if (!book) notFound();

  const session = await getSession();
  if (!session) return <ResumeReading slug={slug} pageCount={book.pageCount} />;

  const [saved] = await db
    .select({ page: readingProgress.page })
    .from(readingProgress)
    .where(and(eq(readingProgress.userId, session.user.id), eq(readingProgress.bookId, book.id)));
  return redirect(`/read/${slug}/${Math.min(Math.max(saved?.page ?? 1, 1), book.pageCount)}`);
}
