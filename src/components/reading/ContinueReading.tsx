import Link from 'next/link';
import { BookCover } from '@/components/books/BookCover';
import type { ContinueBook } from '@/lib/reading/library';

/** «كمّل من حيث وقفت»: up to three books in progress, each one tap from its page. */
export function ContinueReading({ books }: { books: ContinueBook[] }) {
  return (
    <section aria-labelledby="continue-title">
      <h2 id="continue-title" className="mb-4 text-2xl font-bold">
        كمّل من حيث وقفت
      </h2>
      {books.length === 0 ? (
        <p className="rounded-2xl bg-sand-light p-6 text-lg text-earth-soft">
          ما بديت كتاب للحين.{' '}
          <Link href="/sections" className="font-bold text-ochre-ink underline underline-offset-4">
            تصفّح الأقسام
          </Link>{' '}
          واختر أول حكاية.
        </p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {books.map((b) => (
            <li key={b.slug} className="flex gap-4 rounded-2xl bg-sand-light p-4">
              <div className="w-20 shrink-0">
                <BookCover slug={b.slug} title={b.title} author={b.authorName} color={b.coverColor} />
              </div>
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-lg font-bold">{b.title}</span>
                <span className="truncate text-base text-earth-soft">{b.authorName}</span>
                <span className="mt-auto text-base text-earth-soft">
                  صفحة {b.page} من {b.pageCount}
                </span>
                <div
                  role="progressbar"
                  aria-label={`تقدّمك في «${b.title}»`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(b.percent * 100)}
                  className="mt-1 h-1.5 overflow-hidden rounded-full bg-sand"
                >
                  <div className="h-full rounded-full bg-ochre" style={{ width: `${Math.round(b.percent * 100)}%` }} />
                </div>
                <Link
                  href={`/read/${b.slug}`}
                  aria-label={`كمّل «${b.title}»`}
                  className="mt-3 self-start rounded-full bg-ochre px-5 py-1 text-lg font-bold text-[#FFF6E6] hover:bg-ochre-ink"
                >
                  كمّل
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
