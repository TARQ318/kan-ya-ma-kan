import { sql } from 'drizzle-orm';
import { z } from 'zod';
import type { Db } from '@/lib/db/client';
import { dailyActivity, readingProgress } from '@/lib/db/schema';
import { riyadhDay } from './day';
import { placeOnShelf } from './progress';
import { getReadableBook } from './queries';

const DAY_MS = 24 * 60 * 60 * 1000;

/** What a browser may send: capped in size, and days only from the last two years. */
export const guestImportSchema = (now: Date) => {
  const oldest = riyadhDay(new Date(now.getTime() - 730 * DAY_MS));
  const newest = riyadhDay(new Date(now.getTime() + DAY_MS));
  return z.object({
    books: z.array(z.object({ slug: z.string().min(1).max(200), page: z.number().int().min(1).max(100_000) })).max(500),
    days: z
      .array(
        z.object({
          day: z
            .string()
            .regex(/^\d{4}-\d{2}-\d{2}$/)
            .refine((d) => d >= oldest && d <= newest),
          pages: z.number().int().min(1).max(1000),
        }),
      )
      .max(800),
  });
};

export type GuestImport = z.infer<ReturnType<typeof guestImportSchema>>;

/**
 * Adds what a guest read in this browser to their account: the furthest page of each book and
 * the most pages per day, so importing the same data again changes nothing. Unknown or
 * unreadable books are skipped.
 */
export async function importGuestProgress(db: Db, userId: string, data: GuestImport, now: Date): Promise<{ books: number; days: number }> {
  const furthest = new Map<string, number>();
  for (const b of data.books) furthest.set(b.slug, Math.max(furthest.get(b.slug) ?? 0, b.page));
  const mostPages = new Map<string, number>();
  for (const d of data.days) mostPages.set(d.day, Math.max(mostPages.get(d.day) ?? 0, d.pages));

  let books = 0;
  await db.transaction(async (tx) => {
    for (const [slug, wanted] of furthest) {
      const book = await getReadableBook(tx, slug);
      if (!book) continue;
      books += 1;
      const page = Math.min(wanted, book.pageCount);
      const chapterPosition = book.toc.find((c) => page >= c.firstPage && page <= c.lastPage)?.position ?? 1;
      await tx
        .insert(readingProgress)
        .values({ userId, bookId: book.id, page, chapterPosition, percent: page / book.pageCount, updatedAt: now })
        .onConflictDoUpdate({
          target: [readingProgress.userId, readingProgress.bookId],
          set: {
            chapterPosition: sql`case when excluded.page > ${readingProgress.page} then excluded.chapter_position else ${readingProgress.chapterPosition} end`,
            page: sql`greatest(${readingProgress.page}, excluded.page)`,
            percent: sql`greatest(${readingProgress.percent}, excluded.percent)`,
          },
        });
      await placeOnShelf(tx, userId, book.id, page === book.pageCount);
    }

    for (const [day, pages] of mostPages) {
      await tx
        .insert(dailyActivity)
        .values({ userId, day, pagesRead: pages })
        .onConflictDoUpdate({
          target: [dailyActivity.userId, dailyActivity.day],
          set: { pagesRead: sql`greatest(${dailyActivity.pagesRead}, excluded.pages_read)` },
        });
    }
  });
  return { books, days: mostPages.size };
}
