import type { BookCardData } from '@/lib/library/queries';
import { BookCard } from './BookCard';

/** Responsive grid of book cards: 2 columns on phones, up to 4 on wide screens. */
export function BookGrid({ books }: { books: BookCardData[] }) {
  return (
    <ul className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-4 lg:gap-x-8">
      {books.map((book) => (
        <li key={book.slug}>
          <BookCard book={book} />
        </li>
      ))}
    </ul>
  );
}
