import { and, eq, sql } from 'drizzle-orm';
import type { Db } from '@/lib/db/client';
import { dailyActivity, readingProgress, shelfItems } from '@/lib/db/schema';
import { riyadhDay } from './day';
import { getReadableBook } from './queries';

export type ProgressInput = { slug: string; page: number; counted: number };

/** Most pages one report can add: 30 s of reading can't honestly cover more. */
const MAX_COUNTED = 20;

const clamp = (n: number, min: number, max: number) => (Number.isFinite(n) ? Math.min(Math.max(Math.trunc(n), min), max) : min);

/**
 * Saves where a signed-in reader is in a book, adds the pages they read to today's Riyadh
 * day, and keeps the book on the right shelf: «reading», or «finished» once the last page is
 * reached (a finished book is never un-finished). Numbers from the browser are clamped.
 */
export async function recordProgress(db: Db, userId: string, input: ProgressInput, now: Date): Promise<'ok' | 'not-found'> {
  const book = await getReadableBook(db, input.slug);
  if (!book) return 'not-found';

  const page = clamp(input.page, 1, book.pageCount);
  const counted = clamp(input.counted, 0, MAX_COUNTED);
  const chapterPosition = book.toc.find((c) => page >= c.firstPage && page <= c.lastPage)?.position ?? 1;
  const percent = page / book.pageCount;
  const mine = and(eq(shelfItems.userId, userId), eq(shelfItems.bookId, book.id));

  await db.transaction(async (tx) => {
    await tx
      .insert(readingProgress)
      .values({ userId, bookId: book.id, page, chapterPosition, percent, updatedAt: now })
      .onConflictDoUpdate({
        target: [readingProgress.userId, readingProgress.bookId],
        set: { page, chapterPosition, percent, updatedAt: now },
      });

    if (counted > 0) {
      await tx
        .insert(dailyActivity)
        .values({ userId, day: riyadhDay(now), pagesRead: counted })
        .onConflictDoUpdate({
          target: [dailyActivity.userId, dailyActivity.day],
          set: { pagesRead: sql`${dailyActivity.pagesRead} + ${counted}` },
        });
    }

    const [finished] = await tx.select().from(shelfItems).where(and(mine, eq(shelfItems.shelf, 'finished')));
    if (page === book.pageCount && !finished) {
      await tx.insert(shelfItems).values({ userId, bookId: book.id, shelf: 'finished' }).onConflictDoNothing();
    }
    if (page === book.pageCount || finished) {
      await tx.delete(shelfItems).where(and(mine, eq(shelfItems.shelf, 'reading')));
    } else {
      await tx.insert(shelfItems).values({ userId, bookId: book.id, shelf: 'reading' }).onConflictDoNothing();
    }
  });
  return 'ok';
}
