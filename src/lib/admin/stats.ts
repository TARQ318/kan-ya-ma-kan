import { and, count, countDistinct, desc, eq, gte, sql } from 'drizzle-orm';
import type { Db } from '@/lib/db/client';
import { books, dailyActivity, rateLimit, readingProgress, user } from '@/lib/db/schema';
import { mailDayKey, RESEND_DAILY_CAP } from '@/lib/email/sender';
import { riyadhDay } from '@/lib/reading/day';

const DAY_MS = 24 * 60 * 60 * 1000;
const TOP_BOOKS = 5;

export type AdminStats = {
  users: { total: number; newThisWeek: number };
  readers: { today: number; week: number };
  pages: { today: number; week: number };
  topBooks: { slug: string; title: string; readers: number }[];
  emails: { today: number; cap: number };
};

/** The numbers on the admin's first page. «This week» is the last 7 Riyadh days, today included. */
export async function getAdminStats(db: Db, now: Date): Promise<AdminStats> {
  const today = riyadhDay(now);
  const weekStart = riyadhDay(new Date(now.getTime() - 6 * DAY_MS));

  const activity = (from: string) =>
    db
      .select({ readers: countDistinct(dailyActivity.userId), pages: sql<number>`coalesce(sum(${dailyActivity.pagesRead}), 0)::int` })
      .from(dailyActivity)
      .where(and(gte(dailyActivity.day, from), sql`${dailyActivity.pagesRead} > 0`));

  const [[users], [newUsers], [todayActivity], [weekActivity], topBooks, [mail]] = await Promise.all([
    db.select({ n: count() }).from(user),
    db.select({ n: count() }).from(user).where(gte(user.createdAt, new Date(now.getTime() - 7 * DAY_MS))),
    activity(today),
    activity(weekStart),
    db
      .select({ slug: books.slug, title: books.title, readers: count() })
      .from(readingProgress)
      .innerJoin(books, eq(books.id, readingProgress.bookId))
      .groupBy(books.id)
      .orderBy(desc(count()), books.title)
      .limit(TOP_BOOKS),
    db.select({ n: rateLimit.count }).from(rateLimit).where(eq(rateLimit.key, mailDayKey(now.toISOString().slice(0, 10)))),
  ]);

  return {
    users: { total: users.n, newThisWeek: newUsers.n },
    readers: { today: todayActivity.readers, week: weekActivity.readers },
    pages: { today: todayActivity.pages, week: weekActivity.pages },
    topBooks,
    emails: { today: mail?.n ?? 0, cap: RESEND_DAILY_CAP },
  };
}
