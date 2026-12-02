import { and, asc, eq, gt } from 'drizzle-orm';
import type { Db } from '@/lib/db/client';
import { authors, books, chapters, chapterTexts, sections } from '@/lib/db/schema';
import { cardFields, isPublished, type BookCardData } from '@/lib/library/queries';

export type TocEntry = { id: number; position: number; title: string; firstPage: number; lastPage: number };

export type ReadableBook = BookCardData & {
  id: number;
  pageCount: number;
  sourceName: string | null;
  sourceUrl: string | null;
  license: string | null;
  attributionText: string | null;
  toc: TocEntry[];
};

export type ReaderPage = { book: ReadableBook; chapter: TocEntry; text: string; page: number };

/** A published book that has text (pageCount > 0), with its table of contents. */
export async function getReadableBook(db: Db, slug: string): Promise<ReadableBook | null> {
  const [book] = await db
    .select({
      ...cardFields,
      id: books.id,
      pageCount: books.pageCount,
      sourceName: books.sourceName,
      sourceUrl: books.sourceUrl,
      license: books.license,
      attributionText: books.attributionText,
    })
    .from(books)
    .innerJoin(authors, eq(books.authorId, authors.id))
    .innerJoin(sections, eq(books.sectionId, sections.id))
    .where(and(eq(books.slug, slug), isPublished, gt(books.pageCount, 0)))
    .limit(1);
  if (!book) return null;

  const toc = await db
    .select({
      id: chapters.id,
      position: chapters.position,
      title: chapters.title,
      firstPage: chapters.firstPage,
      lastPage: chapters.lastPage,
    })
    .from(chapters)
    .where(eq(chapters.bookId, book.id))
    .orderBy(asc(chapters.position));
  return { ...book, toc };
}

/** Slugs of every published book that has text (for prerendering page 1 of each). */
export async function readableBookSlugs(db: Db): Promise<string[]> {
  const rows = await db
    .select({ slug: books.slug })
    .from(books)
    .where(and(isPublished, gt(books.pageCount, 0)))
    .orderBy(asc(books.slug));
  return rows.map((r) => r.slug);
}

/** Card data of every readable book, by slug (for the guest «كمّل من حيث وقفت» card). */
export async function readableBookCards(db: Db): Promise<Record<string, BookCardData & { pageCount: number }>> {
  const rows = await db
    .select({ ...cardFields, pageCount: books.pageCount })
    .from(books)
    .innerJoin(authors, eq(books.authorId, authors.id))
    .innerJoin(sections, eq(books.sectionId, sections.id))
    .where(and(isPublished, gt(books.pageCount, 0)));
  return Object.fromEntries(rows.map((r) => [r.slug, r]));
}

/** The only place that knows where chapter text lives (Postgres now; R2 later if needed). */
export async function chapterPages(db: Db, chapterId: number): Promise<string[]> {
  const [row] = await db.select({ pages: chapterTexts.pages }).from(chapterTexts).where(eq(chapterTexts.chapterId, chapterId));
  return row?.pages ?? [];
}

/** The pure part of a page lookup: which chapter holds `page`, and its index there. */
export function locatePage(book: ReadableBook, page: number): { chapter: TocEntry; index: number } | null {
  if (!Number.isInteger(page) || page < 1 || page > book.pageCount) return null;
  const chapter = book.toc.find((c) => page >= c.firstPage && page <= c.lastPage);
  return chapter ? { chapter, index: page - chapter.firstPage } : null;
}

/**
 * One page of a readable book, or null when `page` is not a whole number in 1…pageCount
 * (Review Focus 1), or the book isn't readable.
 */
export async function getReaderPage(db: Db, slug: string, page: number): Promise<ReaderPage | null> {
  if (!Number.isInteger(page) || page < 1) return null;
  const book = await getReadableBook(db, slug);
  const located = book && locatePage(book, page);
  if (!book || !located) return null;
  const text = (await chapterPages(db, located.chapter.id))[located.index];
  return text === undefined ? null : { book, chapter: located.chapter, text, page };
}
