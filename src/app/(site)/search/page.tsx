import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { BookGrid } from '@/components/books/BookGrid';
import { SectionChips } from '@/components/site/SectionChips';
import { bookCount } from '@/lib/arabic/plural';
import { cachedSearch } from '@/lib/library/cached';
import { normalizeQuery, SEARCH_MAX_LENGTH, SEARCH_MIN_LENGTH } from '@/lib/library/search';

export const metadata: Metadata = {
  title: 'البحث · كان يا ما كان',
  description: 'ابحث في مكتبة «كان يا ما كان» باسم الكتاب أو المؤلف، بهمزة أو بدونها، وبالتشكيل أو بدونه.',
  // Result pages are endless variations; keep them out of search engines.
  robots: { index: false, follow: true },
};

const SUGGESTIONS = ['ابن خلدون', 'كليلة ودمنة', 'الرحلات', 'السيرة النبوية'];

type SearchParams = PageProps<'/search'>['searchParams'];

export default function SearchPage({ searchParams }: PageProps<'/search'>) {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-8 sm:px-6">
      <h1 className="text-5xl font-bold">البحث</h1>
      <Suspense fallback={<SearchForm />}>
        <SearchResults searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function SearchResults({ searchParams }: { searchParams: SearchParams }) {
  const raw = (await searchParams).q;
  const query = (Array.isArray(raw) ? raw[0] : raw ?? '').slice(0, SEARCH_MAX_LENGTH);
  const normalized = normalizeQuery(query);

  if ([...normalized].length < SEARCH_MIN_LENGTH) {
    return (
      <>
        <SearchForm value={query} autoFocus />
        <Prompt title={normalized ? 'اكتب حرفين على الأقل' : 'اكتب اسم كتاب أو مؤلف'}>
          <p className="text-lg text-earth-soft">بالهمزة أو بدونها، وبالتشكيل أو بدونه، نلقاه لك. جرّب مثلًا:</p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {SUGGESTIONS.map((s) => (
              <li key={s}>
                <Link
                  href={`/search?q=${encodeURIComponent(s)}`}
                  className="inline-block rounded-full border border-[#C9A877] bg-sand-light/60 px-4 py-1.5 text-lg hover:border-ochre"
                >
                  {s}
                </Link>
              </li>
            ))}
          </ul>
        </Prompt>
      </>
    );
  }

  const books = await cachedSearch(normalized);
  return (
    <>
      <SearchForm value={query} />
      {books.length === 0 ? (
        <Prompt title="ما لقينا شي، جرّب كلمة ثانية">
          <p className="text-lg text-earth-soft">أو تصفّح الأقسام:</p>
          <div className="mt-3">
            <Suspense>
              <SectionChips />
            </Suspense>
          </div>
        </Prompt>
      ) : (
        <section aria-labelledby="results" className="mt-8">
          <h2 id="results" className="sr-only">
            نتائج البحث
          </h2>
          <p role="status" className="mb-6 text-lg text-earth-soft">
            «{query.trim()}»: {bookCount(books.length)}
          </p>
          <BookGrid books={books} />
        </section>
      )}
    </>
  );
}

function SearchForm({ value = '', autoFocus = false }: { value?: string; autoFocus?: boolean }) {
  return (
    <form
      action="/search"
      role="search"
      className="mt-6 flex max-w-2xl overflow-hidden rounded-xl border-[1.5px] border-[#C9A877] bg-sand-light shadow-sm focus-within:border-ochre"
    >
      <label htmlFor="search-q" className="sr-only">
        ابحث في المكتبة
      </label>
      <input
        id="search-q"
        name="q"
        type="search"
        defaultValue={value}
        maxLength={SEARCH_MAX_LENGTH}
        // Landing on the search page with nothing typed: the reader came here to type.
        autoFocus={autoFocus}
        placeholder="اسم كتاب أو مؤلف أو قسم"
        className="min-w-0 flex-1 bg-transparent px-4 py-3 text-xl placeholder:text-[#7A6248] focus:outline-none"
      />
      <button type="submit" className="cursor-pointer bg-ochre px-6 text-xl font-bold text-[#FFF6E6] hover:bg-[#7E4524] sm:px-8">
        ابحث
      </button>
    </form>
  );
}

function Prompt({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mt-8 rounded-2xl border border-dashed border-[#C9A877] p-6 sm:p-8">
      <p className="text-2xl font-bold">{title}</p>
      <div className="mt-2">{children}</div>
    </div>
  );
}
