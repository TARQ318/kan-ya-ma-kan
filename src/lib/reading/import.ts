import { and, eq, gt, inArray, sql } from 'drizzle-orm';
import { z } from 'zod';
import type { Db } from '@/lib/db/client';
import { books, chapters, dailyActivity, readingProgress } from '@/lib/db/schema';
import { riyadhDay } from './day';
import { placeOnShelf } from './progress';

const DAY_MS = 24 * 60 * 60 * 1000;

const isCalendarDay = (d: string) => {
  const t = Date.parse(`${d}T00:00:00Z`);
  return !Number.isNaN(t) && new Date(t).toISOString().startsWith(d);
};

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
            // A real calendar day (2026-02-30 is not), within the window.
            .refine((d) => isCalendarDay(d) && d >= oldest && d <= newest),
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
 * unreadable books are skipped. The work is a fixed handful of statements whatever the browser
 * sends (one lookup per table, one multi-row write), and rows are only rewritten when the new
 * value is higher (security audit run-1).
 */
export async function importGuestProgress(db: Db, userId: string, data: GuestImport, now: Date): Promise<{ books: number; days: number }> {
  const furthest = new Map<string, number>();
  for (const b of data.books) furthest.set(b.slug, Math.max(furthest.get(b.slug) ?? 0, b.page));
  const mostPages = new Map<string, number>();
  for (const d of data.days) mostPages.set(d.day, Math.max(mostPages.get(d.day) ?? 0, d.pages));

  let found = 0;
  await db.transaction(async (tx) => {
    const readable = furthest.size
      ? await tx
          .select({ id: books.id, slug: books.slug, pageCount: books.pageCount })
          .from(books)
          .where(and(inArray(books.slug, [...furthest.keys()]), eq(books.status, 'published'), gt(books.pageCount, 0)))
      : [];
    found = readable.length;
    if (readable.length) {
      const toc = await tx
        .select({ bookId: chapters.bookId, position: chapters.position, firstPage: chapters.firstPage, lastPage: chapters.lastPage })
        .from(chapters)
        .where(inArray(chapters.bookId, readable.map((b) => b.id)));
      const rows = readable.map((book) => {
        const page = Math.min(furthest.get(book.slug)!, book.pageCount);
        const chapterPosition = toc.find((c) => c.bookId === book.id && page >= c.firstPage && page <= c.lastPage)?.position ?? 1;
        return { userId, bookId: book.id, page, chapterPosition, percent: page / book.pageCount, updatedAt: now };
      });
      await tx
        .insert(readingProgress)
        .values(rows)
        .onConflictDoUpdate({
          target: [readingProgress.userId, readingProgress.bookId],
          set: {
            chapterPosition: sql`excluded.chapter_position`,
            page: sql`excluded.page`,
            percent: sql`excluded.percent`,
          },
          setWhere: sql`excluded.page > ${readingProgress.page}`,
        });
      for (const book of readable) {
        await placeOnShelf(tx, userId, book.id, Math.min(furthest.get(book.slug)!, book.pageCount) === book.pageCount);
      }
    }

    if (mostPages.size) {
      await tx
        .insert(dailyActivity)
        .values([...mostPages].map(([day, pages]) => ({ userId, day, pagesRead: pages })))
        .onConflictDoUpdate({
          target: [dailyActivity.userId, dailyActivity.day],
          set: { pagesRead: sql`excluded.pages_read` },
          setWhere: sql`excluded.pages_read > ${dailyActivity.pagesRead}`,
        });
    }
  });
  return { books: found, days: mostPages.size };
}
