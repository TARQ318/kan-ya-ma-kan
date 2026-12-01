import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { ResumeReading } from '@/components/reader/ResumeReading';
import { cachedReadableBook } from '@/lib/reading/cached';

export const metadata = { robots: { index: false } };

/** /read/<slug> opens the book where this reader left it. */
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
  return <ResumeReading slug={slug} pageCount={book.pageCount} />;
}
