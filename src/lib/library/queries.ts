import { and, asc, desc, eq, ne, sql } from 'drizzle-orm';
import type { Db } from '@/lib/db/client';
import { authors, books, sections } from '@/lib/db/schema';

/**
 * Read-only library queries for public pages. Every query here shows published
 * books only: drafts and hidden books never leave the database (plan, Global Constraints).
 * Pages call the cached wrappers in `./cached.ts`, not these directly.
 */

export const BOOKS_PER_PAGE = 12;

export type Section = {
  id: number;
  slug: string;
  name: string;
  description: string;
  rule: string;
  sortOrder: number;
  coverColor: string;
  /** Published books only. */
  bookCount: number;
};

export type BookCardData = {
  slug: string;
  title: string;
  authorName: string;
  sectionSlug: string;
  sectionName: string;
  coverColor: string;
};

export type BookDetail = BookCardData & {
  id: number;
  sectionId: number;
  description: string;
  pageCount: number;
  sourceName: string | null;
  sourceUrl: string | null;
  license: string | null;
  attributionText: string | null;
  publishedAt: Date | null;
  author: {
    slug: string;
    name: string;
    deathYearHijri: number | null;
    deathYearGregorian: number | null;
    bio: string;
  };
};

export type SectionPage = { books: BookCardData[]; page: number; pages: number };

export const isPublished = eq(books.status, 'published');
const newestFirst = [desc(books.publishedAt), desc(books.id)] as const;

const sectionFields = {
  id: sections.id,
  slug: sections.slug,
  name: sections.name,
  description: sections.description,
  rule: sections.rule,
  sortOrder: sections.sortOrder,
  coverColor: sections.coverColor,
  bookCount: sql<number>`count(${books.id})::int`,
};

/** Sections with their published-book count (a join, so columns stay table-qualified). */
function selectSections(db: Db) {
  return db
    .select(sectionFields)
    .from(sections)
    .leftJoin(books, and(eq(books.sectionId, sections.id), eq(books.status, 'published')))
    .groupBy(sections.id);
}

/** The columns of a BookCardData (shared with search.ts). */
export const cardFields = {
  slug: books.slug,
  title: books.title,
  authorName: authors.name,
  sectionSlug: sections.slug,
  sectionName: sections.name,
  coverColor: sections.coverColor,
};

/** Book cards: book + author + section. */
function selectCards(db: Db) {
  return db
    .select(cardFields)
    .from(books)
    .innerJoin(authors, eq(books.authorId, authors.id))
    .innerJoin(sections, eq(books.sectionId, sections.id));
}

/** Clamps any requested page (0, -3, NaN, 1.7, 999, Infinity) into 1…pages. */
export function clampPage(page: number, pages: number): number {
  if (Number.isNaN(page)) return 1;
  return Math.min(Math.max(Math.floor(page), 1), pages);
}

export async function listSections(db: Db): Promise<Section[]> {
  return selectSections(db).orderBy(asc(sections.sortOrder));
}

export async function getSection(db: Db, slug: string): Promise<Section | null> {
  const [row] = await selectSections(db).where(eq(sections.slug, slug)).limit(1);
  return row ?? null;
}

export async function getSectionBooks(db: Db, sectionId: number, page: number): Promise<SectionPage> {
  const inSection = and(eq(books.sectionId, sectionId), isPublished);
  const [{ total }] = await db.select({ total: sql<number>`count(*)::int` }).from(books).where(inSection);
  const pages = Math.max(1, Math.ceil(total / BOOKS_PER_PAGE));
  const current = clampPage(page, pages);
  const rows = await selectCards(db)
    .where(inSection)
    .orderBy(...newestFirst)
    .limit(BOOKS_PER_PAGE)
    .offset((current - 1) * BOOKS_PER_PAGE);
  return { books: rows, page: current, pages };
}

export async function getBook(db: Db, slug: string): Promise<BookDetail | null> {
  const [row] = await db
    .select({
      ...cardFields,
      id: books.id,
      sectionId: books.sectionId,
      description: books.description,
      pageCount: books.pageCount,
      sourceName: books.sourceName,
      sourceUrl: books.sourceUrl,
      license: books.license,
      attributionText: books.attributionText,
      publishedAt: books.publishedAt,
      author: {
        slug: authors.slug,
        name: authors.name,
        deathYearHijri: authors.deathYearHijri,
        deathYearGregorian: authors.deathYearGregorian,
        bio: authors.bio,
      },
    })
    .from(books)
    .innerJoin(authors, eq(books.authorId, authors.id))
    .innerJoin(sections, eq(books.sectionId, sections.id))
    .where(and(eq(books.slug, slug), isPublished))
    .limit(1);
  return row ?? null;
}

/** Other published books from the same section, newest first. */
export async function relatedBooks(
  db: Db,
  book: Pick<BookDetail, 'id' | 'sectionId'>,
  limit = 4,
): Promise<BookCardData[]> {
  return selectCards(db)
    .where(and(eq(books.sectionId, book.sectionId), ne(books.id, book.id), isPublished))
    .orderBy(...newestFirst)
    .limit(limit);
}

/** Every published book's slug (for prerendering book pages). */
export async function publishedBookSlugs(db: Db): Promise<string[]> {
  const rows = await db.select({ slug: books.slug }).from(books).where(isPublished).orderBy(asc(books.slug));
  return rows.map((r) => r.slug);
}

/** «وصل حديثًا» on the homepage: newest published first. */
export async function featuredBooks(db: Db, limit = 8): Promise<BookCardData[]> {
  return selectCards(db).where(isPublished).orderBy(...newestFirst).limit(limit);
}
