import { and, desc, eq } from 'drizzle-orm';
import type { Db } from '@/lib/db/client';
import { authors, books, dailyActivity, readingProgress, sections, shelfItems, userGoals } from '@/lib/db/schema';
import { cardFields, isPublished, type BookCardData } from '@/lib/library/queries';
import { riyadhDay } from './day';
import { computeStreak } from './streak';

export type ShelfName = 'reading' | 'finished' | 'want' | 'favorite';
export type ContinueBook = BookCardData & { page: number; pageCount: number; percent: number };

export type MyLibrary = {
  continueReading: ContinueBook[];
  streak: { current: number; longest: number };
  today: { pages: number; goal: number };
  week: { day: string; pages: number }[];
  shelves: Record<ShelfName, BookCardData[]>;
  challenge: { year: number; goal: number | null; finished: number };
};

export const DAILY_GOALS = [5, 10, 20, 30] as const;
export type DailyGoal = (typeof DAILY_GOALS)[number];
const DEFAULT_DAILY_GOAL = 10;
const DAY_MS = 24 * 60 * 60 * 1000;

const toCard = (r: BookCardData): BookCardData => ({
  slug: r.slug,
  title: r.title,
  authorName: r.authorName,
  sectionSlug: r.sectionSlug,
  sectionName: r.sectionName,
  coverColor: r.coverColor,
});

/** Everything «مكتبتي» shows, for one reader, as of `now` (days are Riyadh days). */
export async function getMyLibrary(db: Db, userId: string, now: Date): Promise<MyLibrary> {
  const today = riyadhDay(now);
  const year = Number(today.slice(0, 4));

  const [progress, shelfRows, activity, [goals]] = await Promise.all([
    db
      .select({ ...cardFields, bookId: books.id, page: readingProgress.page, pageCount: books.pageCount, percent: readingProgress.percent })
      .from(readingProgress)
      .innerJoin(books, eq(readingProgress.bookId, books.id))
      .innerJoin(authors, eq(books.authorId, authors.id))
      .innerJoin(sections, eq(books.sectionId, sections.id))
      .where(and(eq(readingProgress.userId, userId), isPublished))
      .orderBy(desc(readingProgress.updatedAt)),
    db
      .select({ ...cardFields, bookId: books.id, shelf: shelfItems.shelf, createdAt: shelfItems.createdAt })
      .from(shelfItems)
      .innerJoin(books, eq(shelfItems.bookId, books.id))
      .innerJoin(authors, eq(books.authorId, authors.id))
      .innerJoin(sections, eq(books.sectionId, sections.id))
      .where(and(eq(shelfItems.userId, userId), isPublished))
      .orderBy(desc(shelfItems.createdAt)),
    db.select({ day: dailyActivity.day, pages: dailyActivity.pagesRead }).from(dailyActivity).where(eq(dailyActivity.userId, userId)),
    db.select().from(userGoals).where(eq(userGoals.userId, userId)),
  ]);

  const shelves: Record<ShelfName, BookCardData[]> = { reading: [], finished: [], want: [], favorite: [] };
  for (const row of shelfRows) shelves[row.shelf].push(toCard(row));
  const finishedIds = new Set(shelfRows.filter((r) => r.shelf === 'finished').map((r) => r.bookId));

  const pagesByDay = new Map(activity.map((a) => [a.day, a.pages]));
  const week = Array.from({ length: 7 }, (_, i) => {
    const day = riyadhDay(new Date(now.getTime() - (6 - i) * DAY_MS));
    return { day, pages: pagesByDay.get(day) ?? 0 };
  });

  return {
    continueReading: progress
      .filter((p) => !finishedIds.has(p.bookId))
      .slice(0, 3)
      .map((p) => ({ ...toCard(p), page: p.page, pageCount: p.pageCount, percent: p.percent })),
    streak: computeStreak(
      activity.filter((a) => a.pages > 0).map((a) => a.day),
      today,
    ),
    today: { pages: pagesByDay.get(today) ?? 0, goal: goals?.dailyPages ?? DEFAULT_DAILY_GOAL },
    week,
    shelves,
    challenge: {
      year,
      goal: goals?.year === year ? (goals.yearlyBooks ?? null) : null,
      finished: shelfRows.filter((r) => r.shelf === 'finished' && riyadhDay(r.createdAt).startsWith(`${year}-`)).length,
    },
  };
}

export async function setDailyGoal(db: Db, userId: string, pages: DailyGoal) {
  await db
    .insert(userGoals)
    .values({ userId, dailyPages: pages })
    .onConflictDoUpdate({ target: userGoals.userId, set: { dailyPages: pages } });
}

export async function setYearlyChallenge(db: Db, userId: string, booksThisYear: number, now: Date) {
  const year = Number(riyadhDay(now).slice(0, 4));
  await db
    .insert(userGoals)
    .values({ userId, yearlyBooks: booksThisYear, year })
    .onConflictDoUpdate({ target: userGoals.userId, set: { yearlyBooks: booksThisYear, year } });
}

/** Puts a published book on «أريد قراءته» or «المفضلة», or takes it off. Null: no such book. */
export async function toggleShelf(db: Db, userId: string, slug: string, shelf: 'want' | 'favorite'): Promise<boolean | null> {
  const [book] = await db.select({ id: books.id }).from(books).where(and(eq(books.slug, slug), isPublished));
  if (!book) return null;
  const where = and(eq(shelfItems.userId, userId), eq(shelfItems.bookId, book.id), eq(shelfItems.shelf, shelf));
  const removed = await db.delete(shelfItems).where(where).returning();
  if (removed.length) return false;
  await db.insert(shelfItems).values({ userId, bookId: book.id, shelf }).onConflictDoNothing();
  return true;
}

/** Which of «أريد قراءته» and «المفضلة» hold this book for this reader. */
export async function bookShelves(db: Db, userId: string, slug: string): Promise<{ want: boolean; favorite: boolean }> {
  const rows = await db
    .select({ shelf: shelfItems.shelf })
    .from(shelfItems)
    .innerJoin(books, eq(shelfItems.bookId, books.id))
    .where(and(eq(shelfItems.userId, userId), eq(books.slug, slug)));
  const has = new Set(rows.map((r) => r.shelf));
  return { want: has.has('want'), favorite: has.has('favorite') };
}
