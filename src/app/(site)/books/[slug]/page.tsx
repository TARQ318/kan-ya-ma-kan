import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { BookCover } from '@/components/books/BookCover';
import { BookGrid } from '@/components/books/BookGrid';
import { Breadcrumbs } from '@/components/site/Breadcrumbs';
import { cachedBook, cachedBookSlugs, cachedRelatedBooks } from '@/lib/library/cached';
import { deathLabel, jsonLd } from '@/lib/library/format';
import type { BookDetail } from '@/lib/library/queries';

export async function generateStaticParams() {
  return (await cachedBookSlugs()).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<'/books/[slug]'>): Promise<Metadata> {
  const book = await cachedBook((await params).slug);
  if (!book) return {};
  return {
    title: `${book.title} · كان يا ما كان`,
    description: `${book.title} لـ${book.authorName}. ${book.description}`.slice(0, 200),
  };
}

// The book content sits in <Suspense> so navigating here is instant: the skeleton shows
// at once and the (usually prerendered) content streams in.
export default function BookPage({ params }: PageProps<'/books/[slug]'>) {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-8 sm:px-6">
      <Suspense fallback={<BookSkeleton />}>
        <BookContent params={params} />
      </Suspense>
    </main>
  );
}

async function BookContent({ params }: Pick<PageProps<'/books/[slug]'>, 'params'>) {
  const book = await cachedBook((await params).slug);
  if (!book) notFound();
  const related = await cachedRelatedBooks(book);
  const died = deathLabel(book.author.deathYearHijri, book.author.deathYearGregorian);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLd({
            '@context': 'https://schema.org',
            '@type': 'Book',
            name: book.title,
            author: { '@type': 'Person', name: book.authorName },
            genre: book.sectionName,
            description: book.description,
            inLanguage: 'ar',
            isAccessibleForFree: true,
          }),
        }}
      />
      <Breadcrumbs
        items={[
          { href: '/', label: 'الرئيسية' },
          { href: '/sections', label: 'الأقسام' },
          { href: `/sections/${book.sectionSlug}`, label: book.sectionName },
          { label: book.title },
        ]}
      />

      <article className="mt-6 grid gap-8 md:grid-cols-[minmax(0,17rem)_1fr] md:gap-12">
        <div className="mx-auto w-full max-w-[11rem] sm:max-w-[15rem] md:max-w-none">
          <BookCover slug={book.slug} title={book.title} author={book.authorName} color={book.coverColor} />
        </div>

        <div>
          <Link
            href={`/sections/${book.sectionSlug}`}
            className="inline-flex items-center gap-2 rounded-full border border-[#C9A877] bg-sand-light/60 px-3 py-1 text-base hover:border-ochre"
          >
            <span aria-hidden="true" className="size-2.5 rounded-full" style={{ background: book.coverColor }} />
            {book.sectionName}
          </Link>
          <h1 className="mt-3 text-4xl leading-tight font-bold sm:text-5xl">{book.title}</h1>
          <p className="mt-3 flex flex-wrap items-baseline gap-x-3 text-xl">
            <span className="font-bold">{book.authorName}</span>
            {died && <span className="text-lg text-earth-soft">{died}</span>}
          </p>
          <p className="mt-5 max-w-[40em] text-xl leading-loose">{book.description}</p>

          <div className="mt-6 flex flex-wrap gap-3">
            <ComingSoonButton label="اقرأ الآن" primary />
            <ComingSoonButton label="نزّل PDF" />
          </div>

          <SourceBlock book={book} />

          {book.author.bio && (
            <section aria-labelledby="about-author" className="mt-6 rounded-2xl border border-[#D9C29A] bg-sand-light p-5">
              <h2 id="about-author" className="text-xl font-bold">
                عن المؤلف
              </h2>
              <p className="mt-2 text-lg leading-relaxed text-earth-soft">{book.author.bio}</p>
            </section>
          )}
        </div>
      </article>

      {related.length > 0 && (
        <section aria-labelledby="related" className="mt-14">
          <h2 id="related" className="mb-6 border-b-2 border-[#D9C29A] pb-3 text-3xl font-bold">
            كتب مشابهة
          </h2>
          <BookGrid books={related} />
        </section>
      )}
    </>
  );
}

function BookSkeleton() {
  return (
    <div aria-hidden="true" className="mt-12 grid animate-pulse gap-8 md:grid-cols-[minmax(0,17rem)_1fr] md:gap-12">
      <div className="mx-auto aspect-[2/3] w-full max-w-[11rem] rounded-md bg-sand-light sm:max-w-[15rem] md:max-w-none" />
      <div className="flex flex-col gap-4">
        <div className="h-7 w-40 rounded-full bg-sand-light" />
        <div className="h-12 w-3/4 rounded-lg bg-sand-light" />
        <div className="h-6 w-1/3 rounded-lg bg-sand-light" />
        <div className="h-24 w-full rounded-lg bg-sand-light" />
      </div>
    </div>
  );
}

/**
 * Reading arrives in phase 3 and PDFs in phase 5. Until then the actions are visible but
 * inert, so readers know what's coming (aria-disabled keeps them focusable and announced).
 */
function ComingSoonButton({ label, primary = false }: { label: string; primary?: boolean }) {
  return (
    <button
      type="button"
      aria-disabled="true"
      className={`inline-flex cursor-not-allowed items-center gap-2 rounded-full px-6 py-2.5 text-xl font-bold ${
        primary ? 'bg-ochre text-[#FFF6E6]' : 'border-[1.5px] border-ochre text-ochre-ink'
      }`}
    >
      {label}
      <span className={`rounded-full px-2 text-sm font-normal ${primary ? 'border border-[#FFF6E6]/60' : 'border border-ochre/50'}`}>قريبًا</span>
    </button>
  );
}

/** Spec §5: every book shows its source, link and licence. */
function SourceBlock({ book }: { book: BookDetail }) {
  const pending = !book.sourceUrl;
  return (
    <section aria-labelledby="source" className="mt-8 rounded-2xl border border-[#D9C29A] p-5">
      <h2 id="source" className="text-xl font-bold">
        المصدر والرخصة
      </h2>
      {pending ? (
        <p className="mt-2 text-lg leading-relaxed text-earth-soft">
          قريبًا. نضيف النص الكامل من مصدر مفتوح، ونذكر هنا المصدر ورابطه ورخصته.
        </p>
      ) : (
        <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-lg">
          <dt className="text-earth-soft">المصدر</dt>
          <dd>
            <a href={book.sourceUrl!} rel="noopener noreferrer" target="_blank" className="text-ochre-ink underline underline-offset-4">
              {book.sourceName}
            </a>
          </dd>
          {book.license && (
            <>
              <dt className="text-earth-soft">الرخصة</dt>
              <dd>{book.license}</dd>
            </>
          )}
          {book.attributionText && (
            <>
              <dt className="text-earth-soft">النسبة</dt>
              <dd>{book.attributionText}</dd>
            </>
          )}
        </dl>
      )}
    </section>
  );
}
