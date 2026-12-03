import { eq } from 'drizzle-orm';
import type { Db } from '@/lib/db/client';
import { books, chapters, chapterTexts } from '@/lib/db/schema';
import { paginate } from './paginate';

export type ChapterInput = { title: string; text: string };

/**
 * Replaces a book's chapters with these, split into ~250-word pages and numbered across
 * the whole book from 1. Sets `books.page_count`. All or nothing, in four statements. Used by the e2e setup,
 * the dev demo script, and the phase 5 book preparation.
 */
export async function saveChapters(db: Db, bookId: number, input: ChapterInput[]): Promise<{ pageCount: number }> {
  const paged = input.map((c) => ({ title: c.title, pages: paginate(c.text) }));
  const empty = paged.find((c) => c.pages.length === 0);
  if (empty) throw new Error(`saveChapters: chapter «${empty.title}» has no text`);

  let next = 1;
  const rows = paged.map((chapter, i) => {
    const firstPage = next;
    next += chapter.pages.length;
    return { bookId, position: i + 1, title: chapter.title, firstPage, lastPage: next - 1, textKey: null };
  });
  const pageCount = next - 1;

  // Four statements whatever the length: a book can have hundreds of chapters, and the database is far away.
  return db.transaction(async (tx) => {
    await tx.delete(chapters).where(eq(chapters.bookId, bookId)); // cascades to chapter_texts
    const inserted = await tx.insert(chapters).values(rows).returning({ id: chapters.id, position: chapters.position });
    await tx.insert(chapterTexts).values(inserted.map((r) => ({ chapterId: r.id, pages: paged[r.position - 1].pages })));
    await tx.update(books).set({ pageCount }).where(eq(books.id, bookId));
    return { pageCount };
  });
}
