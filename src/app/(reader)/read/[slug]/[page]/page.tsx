import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { Suspense } from 'react';
import { BookGrid } from '@/components/books/BookGrid';
import { SourceBlock } from '@/components/books/SourceBlock';
import { PageTurner } from '@/components/reader/PageTurner';
import { ReaderControls } from '@/components/reader/ReaderControls';
import { ReaderIsland } from '@/components/reader/ReaderIsland';
import { LocalProgressSync } from '@/components/reading/LocalProgressSync';
import { getSession } from '@/lib/auth/session';
import { cachedBook, cachedRelatedBooks } from '@/lib/library/cached';
import { cachedReadableSlugs, cachedReaderPage } from '@/lib/reading/cached';
import type { ReaderPage } from '@/lib/reading/queries';

type Params = PageProps<'/read/[slug]/[page]'>['params'];

const PAGE_PATTERN = /^[1-9]\d{0,5}$/;
const arabicNumber = (n: number) => n.toLocaleString('ar-EG');

export async function generateStaticParams() {
  const slugs = await cachedReadableSlugs();
  // Cache Components needs at least one sample; before any book has text, a placeholder
  // that renders the not-found page.
  return slugs.length ? slugs.map((slug) => ({ slug, page: '1' })) : [{ slug: 'no-readable-books-yet', page: '1' }];
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug, page } = await params;
  const data = PAGE_PATTERN.test(page) ? await cachedReaderPage(slug, Number(page)) : null;
  if (!data) return {};
  return {
    title: `${data.book.title} · صفحة ${data.page} · كان يا ما كان`,
    description: `اقرأ «${data.book.title}» لـ${data.book.authorName} كاملًا ومجانًا.`,
    // Page 1 stands for the book; the rest would only crowd search results.
    robots: data.page === 1 ? undefined : { index: false, follow: true },
  };
}

export default function ReaderRoute({ params }: { params: Params }) {
  return (
    <Suspense fallback={<SheetSkeleton />}>
      <Reader params={params} />
    </Suspense>
  );
}

async function Reader({ params }: { params: Params }) {
  const { slug, page: raw } = await params;
  if (raw === '0') redirect(`/read/${slug}/1`);
  if (!PAGE_PATTERN.test(raw)) notFound();
  const data = await cachedReaderPage(slug, Number(raw));
  if (!data) notFound();

  const { book, chapter, text, page } = data;
  const prevHref = page > 1 ? `/read/${slug}/${page - 1}` : undefined;
  const nextHref = page < book.pageCount ? `/read/${slug}/${page + 1}` : undefined;
  const isLast = page === book.pageCount;

  return (
    <>
      <header className="rd-paper sticky top-0 z-10 border-b rd-line">
        <div className="mx-auto flex h-14 max-w-3xl items-center gap-3 px-3 sm:px-5">
          <Link href={`/books/${slug}`} className="rd-accent flex shrink-0 items-center gap-1 text-lg hover:underline">
            <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="m9 6 6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            الكتاب
          </Link>
          <h1 className="min-w-0 flex-1 truncate text-center text-lg font-bold">{book.title}</h1>
          <ReaderControls slug={slug} currentChapter={chapter.position} toc={book.toc} />
        </div>
        <div
          role="progressbar"
          aria-label={`صفحة ${page} من ${book.pageCount}`}
          aria-valuemin={1}
          aria-valuemax={book.pageCount}
          aria-valuenow={page}
          className="h-0.5 bg-[var(--rd-line)]"
        >
          <div className="h-full bg-[var(--rd-accent)]" style={{ width: `${(page / book.pageCount) * 100}%` }} />
        </div>
      </header>

      <main className="flex-1 px-3 py-6 sm:px-5 sm:py-10">
        <PageTurner prevHref={prevHref} nextHref={nextHref}>
          <p className="rd-runhead">{chapter.title}</p>
          <div className="rd-text">
            {text.split('\n\n').map((paragraph, i) => (
              <p key={i}>{paragraph}</p>
            ))}
          </div>
          <div className="rd-folio" aria-hidden="true">
            {arabicNumber(page)}
          </div>
        </PageTurner>

        <nav aria-label="تقليب الصفحات" className="mx-auto mt-6 flex max-w-[38rem] items-center justify-between text-lg">
          {prevHref ? (
            <Link href={prevHref} rel="prev" className="rd-accent flex items-center gap-1 rounded-lg px-3 py-2 hover:bg-[var(--rd-line)]">
              <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="m9 6 6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              السابقة
            </Link>
          ) : (
            <span />
          )}
          <span className="rd-muted text-base" aria-hidden="true">
            {page} / {book.pageCount}
          </span>
          {nextHref ? (
            <Link href={nextHref} rel="next" className="rd-accent flex items-center gap-1 rounded-lg px-3 py-2 hover:bg-[var(--rd-line)]">
              التالية
              <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="m15 6-6 6 6 6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </Link>
          ) : (
            <span />
          )}
        </nav>

        {isLast && <EndOfBook data={data} />}
      </main>
      {/* Its own boundary: the session stays out of the cached page text. */}
      <Suspense fallback={null}>
        <ReaderSession slug={slug} page={page} pageCount={book.pageCount} chapter={chapter.position} />
      </Suspense>
    </>
  );
}

async function ReaderSession(props: { slug: string; page: number; pageCount: number; chapter: number }) {
  const session = await getSession();
  return (
    <>
      <ReaderIsland {...props} signedIn={session !== null} />
      {session && <LocalProgressSync userId={session.user.id} />}
    </>
  );
}

async function EndOfBook({ data }: { data: ReaderPage }) {
  const detail = await cachedBook(data.book.slug);
  const related = detail ? await cachedRelatedBooks(detail) : [];
  return (
    <section aria-labelledby="the-end" className="mx-auto mt-12 max-w-3xl">
      <div className="rd-paper rounded-2xl p-6 text-center sm:p-8">
        <h2 id="the-end" className="text-3xl font-bold">
          خلصت الكتاب!
        </h2>
        <p className="rd-muted mt-2 text-lg">وصلت لآخر صفحة في «{data.book.title}». قراءة ممتعة كانت، صح؟</p>
        <div className="mt-4 flex flex-wrap justify-center gap-4 text-lg">
          <Link href={`/books/${data.book.slug}`} className="rd-accent underline underline-offset-4">
            صفحة الكتاب
          </Link>
          <Link href="/sections" className="rd-accent underline underline-offset-4">
            تصفّح الأقسام
          </Link>
        </div>
      </div>
      <SourceBlock book={data.book} tone="reader" className="mt-6 text-start" />
      {related.length > 0 && (
        <div className="mt-10">
          <h2 className="mb-6 text-2xl font-bold">كتب مشابهة</h2>
          <BookGrid books={related} />
        </div>
      )}
    </section>
  );
}

function SheetSkeleton() {
  return (
    <div aria-hidden="true" className="flex-1 px-3 py-6 sm:px-5 sm:py-10">
      <div className="rd-sheet min-h-[70dvh] animate-pulse" />
    </div>
  );
}
