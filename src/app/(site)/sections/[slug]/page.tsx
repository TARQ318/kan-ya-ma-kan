import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { BookGrid } from '@/components/books/BookGrid';
import { Breadcrumbs } from '@/components/site/Breadcrumbs';
import { Pagination } from '@/components/site/Pagination';
import { bookCount } from '@/lib/arabic/plural';
import { cachedSection, cachedSectionBooks, cachedSections } from '@/lib/library/cached';
import type { Section } from '@/lib/library/queries';

export async function generateStaticParams() {
  const sections = await cachedSections();
  return sections.map((s) => ({ slug: s.slug }));
}

export async function generateMetadata({ params }: PageProps<'/sections/[slug]'>): Promise<Metadata> {
  const section = await cachedSection((await params).slug);
  if (!section) return {};
  return { title: `${section.name} · كان يا ما كان`, description: section.description };
}

// Everything that reads the URL sits in <Suspense>, so navigating here is instant.
export default function SectionPage({ params, searchParams }: PageProps<'/sections/[slug]'>) {
  return (
    <main className="flex-1">
      <Suspense fallback={<GridSkeleton className="mx-auto mt-40 w-full max-w-6xl px-4 sm:px-6" />}>
        <SectionContent params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function SectionContent({ params, searchParams }: PageProps<'/sections/[slug]'>) {
  const section = await cachedSection((await params).slug);
  if (!section) notFound();

  return (
    <>
      <header className="border-b border-[#D9C29A]">
        <div aria-hidden="true" className="h-2" style={{ background: section.coverColor }} />
        <div className="mx-auto w-full max-w-6xl px-4 pt-6 pb-8 sm:px-6">
          <Breadcrumbs items={[{ href: '/', label: 'الرئيسية' }, { href: '/sections', label: 'الأقسام' }, { label: section.name }]} />
          <h1 className="mt-4 text-5xl leading-tight font-bold">{section.name}</h1>
          <p className="mt-3 max-w-[38em] text-xl leading-loose text-earth-soft">{section.description}</p>
          <p className="mt-4 inline-flex flex-wrap gap-x-2 rounded-xl border border-[#D9C29A] bg-sand-light px-4 py-2 text-lg">
            <span className="text-earth-soft">يدخل في هذا القسم:</span>
            <span>{section.rule}</span>
          </p>
          <p className="mt-3 text-lg font-bold text-ochre-ink">{bookCount(section.bookCount)}</p>
        </div>
      </header>

      <div className="mx-auto w-full max-w-6xl px-4 pt-8 sm:px-6">
        <Suspense fallback={<GridSkeleton />}>
          <SectionBooks section={section} searchParams={searchParams} />
        </Suspense>
      </div>
    </>
  );
}

async function SectionBooks({
  section,
  searchParams,
}: {
  section: Section;
  searchParams: PageProps<'/sections/[slug]'>['searchParams'];
}) {
  const raw = (await searchParams).page;
  const requested = Number(Array.isArray(raw) ? raw[0] : (raw ?? 1));
  const { books, page, pages } = await cachedSectionBooks({ id: section.id, slug: section.slug }, requested);

  if (books.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-[#C9A877] p-10 text-center">
        <p className="text-2xl font-bold">ما فيه كتب في هذا القسم للحين</p>
        <p className="mt-2 text-lg text-earth-soft">نضيف كتبًا جديدة باستمرار. تصفّح الأقسام الثانية لين ذاك الوقت.</p>
        <Link href="/sections" className="mt-4 inline-block text-lg font-bold text-ochre-ink hover:underline">
          كل الأقسام
        </Link>
      </div>
    );
  }

  return (
    <>
      <BookGrid books={books} />
      <Pagination path={`/sections/${section.slug}`} page={page} pages={pages} />
    </>
  );
}

function GridSkeleton({ className = '' }: { className?: string }) {
  return (
    <ul
      aria-hidden="true"
      className={`grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-4 lg:gap-x-8 ${className}`}
    >
      {Array.from({ length: 4 }, (_, i) => (
        <li key={i} className="aspect-[2/3] animate-pulse rounded-md bg-sand-light" />
      ))}
    </ul>
  );
}
