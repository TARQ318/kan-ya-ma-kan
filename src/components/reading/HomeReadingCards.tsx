import Link from 'next/link';
import { BookCover } from '@/components/books/BookCover';
import { dayCount, pageCount } from '@/lib/arabic/plural';
import type { ContinueBook } from '@/lib/reading/library';

export type HomeReading = {
  book: ContinueBook | null;
  streak: number;
  today: { pages: number; goal: number };
};

/**
 * The homepage's «كمّل من حيث وقفت» and streak, for accounts and guests alike (plain JSX so
 * both the server and the guest's browser can render it). Nothing shows without reading.
 */
export function HomeReadingCards({ book, streak, today }: HomeReading) {
  if (!book && !streak) return null;
  return (
    <div className="mx-auto mt-6 grid w-full max-w-6xl gap-4 px-4 sm:px-6 md:grid-cols-[2fr_1fr]">
      {book && (
        <section aria-labelledby="home-continue" className="flex gap-4 rounded-2xl border border-[#D9C29A] bg-sand-light p-4">
          <div className="w-16 shrink-0">
            <BookCover slug={book.slug} title={book.title} author={book.authorName} color={book.coverColor} />
          </div>
          <div className="flex min-w-0 flex-1 flex-col">
            <h2 id="home-continue" className="text-lg text-earth-soft">
              كمّل من حيث وقفت
            </h2>
            <p className="truncate text-xl font-bold">{book.title}</p>
            <p className="text-base text-earth-soft">
              صفحة {book.page} من {book.pageCount}
            </p>
            <div className="mt-auto flex items-center gap-3 pt-2">
              <div aria-hidden="true" className="h-1.5 flex-1 overflow-hidden rounded-full bg-sand">
                <div className="h-full rounded-full bg-ochre" style={{ width: `${Math.round(book.percent * 100)}%` }} />
              </div>
              <Link
                href={`/read/${book.slug}`}
                aria-label={`كمّل «${book.title}»`}
                className="rounded-full bg-ochre px-5 py-1 text-lg font-bold text-[#FFF6E6] hover:bg-ochre-ink"
              >
                كمّل
              </Link>
            </div>
          </div>
        </section>
      )}
      <section aria-labelledby="home-streak" className="flex items-center gap-3 rounded-2xl border border-[#D9C29A] bg-sand-light p-4">
        <svg viewBox="0 0 24 24" className={`size-10 shrink-0 ${streak ? 'text-ochre' : 'text-clay'}`} aria-hidden="true">
          <path
            fill="currentColor"
            d="M12 2c.6 3.2-1 5.1-2.6 6.9C7.9 10.6 6.5 12.2 6.5 15a5.5 5.5 0 0 0 11 0c0-2.4-1.2-4.2-2.4-5.6-.2 1.3-.8 2.3-1.8 2.9.3-3.6-.6-7.5-1.3-10.3Z"
          />
        </svg>
        <div>
          <h2 id="home-streak" className="text-lg text-earth-soft">
            سلسلة القراءة
          </h2>
          <p className="text-xl font-bold">{streak ? dayCount(streak) : 'ابدأ سلسلتك اليوم'}</p>
          <p className="text-base text-earth-soft">
            اليوم: {today.pages} من {pageCount(today.goal)}
          </p>
        </div>
      </section>
    </div>
  );
}
