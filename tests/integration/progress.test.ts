import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { and, eq } from 'drizzle-orm';
import { createTestDb, type TestDb } from '../helpers/test-db';
import * as s from '@/lib/db/schema';
import { seed } from '../../scripts/seed';
import { saveChapters } from '@/lib/reading/chapters';
import { recordProgress } from '@/lib/reading/progress';

let t: TestDb;
let bookId: number;
const words = (n: number) => Array.from({ length: n }, (_, i) => `كلمة${i}`).join(' ');
const NOW = new Date('2026-12-10T09:00:00Z');

async function addUser(id: string) {
  await t.db.insert(s.user).values({ id, name: id, email: `${id}@example.com` });
}
const progressOf = async (userId: string) =>
  (await t.db.select().from(s.readingProgress).where(and(eq(s.readingProgress.userId, userId), eq(s.readingProgress.bookId, bookId))))[0];
const shelvesOf = async (userId: string) =>
  (await t.db.select({ shelf: s.shelfItems.shelf }).from(s.shelfItems).where(eq(s.shelfItems.userId, userId))).map((r) => r.shelf).sort();
const daysOf = async (userId: string) =>
  t.db.select({ day: s.dailyActivity.day, pages: s.dailyActivity.pagesRead }).from(s.dailyActivity).where(eq(s.dailyActivity.userId, userId));

beforeAll(async () => {
  t = await createTestDb();
  await seed(t.db);
  const [kalila] = await t.db.select().from(s.books).where(eq(s.books.slug, 'kalila-wa-dimna'));
  bookId = kalila.id;
  // 5 pages: chapter 1 is pages 1–3, chapter 2 pages 4–5.
  await saveChapters(t.db, bookId, [
    { title: 'الأول', text: words(750) },
    { title: 'الثاني', text: words(500) },
  ]);
  for (const id of ['u1', 'u2', 'u3', 'u4', 'u5']) await addUser(id);
});
afterAll(async () => {
  await t.close();
});

describe('recordProgress', () => {
  test('saves the place, the chapter, the percent, the day and the «reading» shelf', async () => {
    expect(await recordProgress(t.db, 'u1', { slug: 'kalila-wa-dimna', page: 4, counted: 2 }, NOW)).toBe('ok');
    expect(await progressOf('u1')).toMatchObject({ page: 4, chapterPosition: 2, percent: 0.8 });
    expect(await daysOf('u1')).toEqual([{ day: '2026-12-10', pages: 2 }]);
    expect(await shelvesOf('u1')).toEqual(['reading']);
  });

  test('the newest write wins, and pages add up per Riyadh day (Review Focus 5)', async () => {
    await recordProgress(t.db, 'u2', { slug: 'kalila-wa-dimna', page: 3, counted: 1 }, NOW);
    await recordProgress(t.db, 'u2', { slug: 'kalila-wa-dimna', page: 2, counted: 1 }, new Date('2026-12-10T20:59:00Z'));
    await recordProgress(t.db, 'u2', { slug: 'kalila-wa-dimna', page: 2, counted: 1 }, new Date('2026-12-10T21:01:00Z'));
    expect((await progressOf('u2')).page).toBe(2);
    expect((await daysOf('u2')).sort((a, b) => a.day.localeCompare(b.day))).toEqual([
      { day: '2026-12-10', pages: 2 },
      { day: '2026-12-11', pages: 1 },
    ]);
  });

  test('hostile numbers are clamped (Review Focus 2)', async () => {
    await recordProgress(t.db, 'u3', { slug: 'kalila-wa-dimna', page: 9999, counted: 1e9 }, NOW);
    expect((await progressOf('u3')).page).toBe(5);
    expect(await daysOf('u3')).toEqual([{ day: '2026-12-10', pages: 20 }]);
    await recordProgress(t.db, 'u3', { slug: 'kalila-wa-dimna', page: -3, counted: -50 }, NOW);
    expect((await progressOf('u3')).page).toBe(1);
    expect(await daysOf('u3')).toEqual([{ day: '2026-12-10', pages: 20 }]);
  });

  test('no pages counted adds no reading day', async () => {
    await recordProgress(t.db, 'u4', { slug: 'kalila-wa-dimna', page: 1, counted: 0 }, NOW);
    expect(await daysOf('u4')).toEqual([]);
  });

  test('an unknown or unreadable book writes nothing', async () => {
    expect(await recordProgress(t.db, 'u4', { slug: 'no-such-book', page: 1, counted: 1 }, NOW)).toBe('not-found');
    expect(await recordProgress(t.db, 'u4', { slug: 'riyad-al-salihin', page: 1, counted: 1 }, NOW)).toBe('not-found'); // no text yet
    const all = await t.db.select().from(s.readingProgress).where(eq(s.readingProgress.userId, 'u4'));
    expect(all).toHaveLength(1);
  });

  test('the last page finishes the book, and it stays finished (Review Focus 5)', async () => {
    await recordProgress(t.db, 'u5', { slug: 'kalila-wa-dimna', page: 2, counted: 1 }, NOW);
    await recordProgress(t.db, 'u5', { slug: 'kalila-wa-dimna', page: 5, counted: 1 }, NOW);
    expect(await shelvesOf('u5')).toEqual(['finished']);
    expect((await progressOf('u5')).percent).toBe(1);
    await recordProgress(t.db, 'u5', { slug: 'kalila-wa-dimna', page: 1, counted: 1 }, NOW);
    expect(await shelvesOf('u5')).toEqual(['finished']);
    expect((await progressOf('u5')).page).toBe(1);
  });
});
