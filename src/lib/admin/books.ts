import { and, asc, count, eq, isNull, sql } from 'drizzle-orm';
import type { Db } from '@/lib/db/client';
import { books, readingProgress, sections } from '@/lib/db/schema';

export type BookStatus = (typeof books.status.enumValues)[number];
export type BookEdit = { description: string; sectionId: number; status: BookStatus };

/** Every book, drafts and hidden ones included, with how many people opened it. */
export async function listAdminBooks(db: Db) {
  return db
    .select({
      slug: books.slug,
      title: books.title,
      status: books.status,
      pageCount: books.pageCount,
      sectionName: sections.name,
      readers: sql<number>`(select count(*)::int from ${readingProgress} where ${readingProgress.bookId} = ${books.id})`,
    })
    .from(books)
    .innerJoin(sections, eq(sections.id, books.sectionId))
    .orderBy(asc(sections.sortOrder), asc(books.title));
}

export async function getAdminBook(db: Db, slug: string) {
  const [book] = await db
    .select({
      slug: books.slug,
      title: books.title,
      description: books.description,
      sectionId: books.sectionId,
      status: books.status,
      pageCount: books.pageCount,
    })
    .from(books)
    .where(eq(books.slug, slug));
  return book ?? null;
}

export const listSectionChoices = (db: Db) =>
  db.select({ id: sections.id, name: sections.name }).from(sections).orderBy(asc(sections.sortOrder));

/** Saves what the admin may change on a book. The first publish stamps `published_at`. */
export async function updateBook(db: Db, slug: string, edit: BookEdit, now: Date): Promise<'saved' | 'not-found' | 'bad-section'> {
  const [section] = await db.select({ n: count() }).from(sections).where(eq(sections.id, edit.sectionId));
  const [book] = await db.select({ id: books.id }).from(books).where(eq(books.slug, slug));
  if (!book) return 'not-found';
  if (!section.n) return 'bad-section';

  await db
    .update(books)
    .set({ description: edit.description.trim(), sectionId: edit.sectionId, status: edit.status, updatedAt: now })
    .where(eq(books.id, book.id));
  if (edit.status === 'published') {
    await db.update(books).set({ publishedAt: now }).where(and(eq(books.id, book.id), isNull(books.publishedAt)));
  }
  return 'saved';
}
