import { eq } from 'drizzle-orm';
import type { Db } from '@/lib/db/client';
import { books, chapters, chapterTexts } from '@/lib/db/schema';
import { paginate } from './paginate';

export type ChapterInput = { title: string; text: string };

/**
 * Replaces a book's chapters with these, split into ~250-word pages and numbered across
 * the whole book from 1. Sets `books.page_count`. All or nothing. Used by the e2e setup,
 * the dev demo script, and the phase 5 book preparation.
 */
export async function saveChapters(db: Db, bookId: number, input: ChapterInput[]): Promise<{ pageCount: number }> {
  const paged = input.map((c) => ({ title: c.title, pages: paginate(c.text) }));
  const empty = paged.find((c) => c.pages.length === 0);
  if (empty) throw new Error(`saveChapters: chapter «${empty.title}» has no text`);

  return db.transaction(async (tx) => {
    await tx.delete(chapters).where(eq(chapters.bookId, bookId)); // cascades to chapter_texts
    let next = 1;
    for (const [i, chapter] of paged.entries()) {
      const firstPage = next;
      const lastPage = next + chapter.pages.length - 1;
      next = lastPage + 1;
      const [row] = await tx
        .insert(chapters)
        .values({ bookId, position: i + 1, title: chapter.title, firstPage, lastPage, textKey: null })
        .returning({ id: chapters.id });
      await tx.insert(chapterTexts).values({ chapterId: row.id, pages: chapter.pages });
    }
    const pageCount = next - 1;
    await tx.update(books).set({ pageCount }).where(eq(books.id, bookId));
    return { pageCount };
  });
}
