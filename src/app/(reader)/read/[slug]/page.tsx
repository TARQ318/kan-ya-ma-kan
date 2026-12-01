import { notFound, redirect } from 'next/navigation';
import { Suspense } from 'react';
import { cachedReadableBook } from '@/lib/reading/cached';

export const metadata = { robots: { index: false } };

/** /read/<slug> opens the book. (Resuming at the saved page comes with reading progress.) */
export default function OpenBook({ params }: PageProps<'/read/[slug]'>) {
  return (
    <Suspense fallback={null}>
      <Open params={params} />
    </Suspense>
  );
}

async function Open({ params }: Pick<PageProps<'/read/[slug]'>, 'params'>): Promise<null> {
  const { slug } = await params;
  if (!(await cachedReadableBook(slug))) notFound();
  return redirect(`/read/${slug}/1`);
}
