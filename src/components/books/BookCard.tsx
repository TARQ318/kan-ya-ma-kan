import Link from 'next/link';
import type { BookCardData } from '@/lib/library/queries';
import { BookCover } from './BookCover';

/** One book in a grid: cover, title, author. The whole card is one link. */
export function BookCard({ book }: { book: BookCardData }) {
  return (
    <Link
      href={`/books/${book.slug}`}
      className="group flex h-full flex-col gap-3 rounded-lg p-1 outline-offset-4 motion-safe:transition-transform motion-safe:hover:-translate-y-1"
    >
      <BookCover slug={book.slug} title={book.title} author={book.authorName} color={book.coverColor} />
      <span className="flex flex-col">
        <span className="text-lg leading-snug font-bold group-hover:underline group-hover:underline-offset-4">{book.title}</span>
        <span className="text-base text-earth-soft">{book.authorName}</span>
      </span>
    </Link>
  );
}
