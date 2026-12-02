import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { eq } from 'drizzle-orm';
import { createTestDb, type TestDb } from '../helpers/test-db';
import * as s from '@/lib/db/schema';
import { seed } from '../../scripts/seed';
import { saveChapters } from '@/lib/reading/chapters';
import { getMyLibrary, setDailyGoal, setYearlyChallenge, toggleShelf } from '@/lib/reading/library';
import { recordProgress } from '@/lib/reading/progress';

let t: TestDb;
const words = (n: number) => Array.from({ length: n }, (_, i) => `كلمة${i}`).join(' ');
// 2026-12-10, 09:00 in Riyadh.
const NOW = new Date('2026-12-10T06:00:00Z');
const daysAgo = (n: number) => new Date(NOW.getTime() - n * 24 * 60 * 60 * 1000);

beforeAll(async () => {
  t = await createTestDb();
  await seed(t.db);
  for (const slug of ['kalila-wa-dimna', 'riyad-al-salihin', 'tarikh-al-tabari']) {
    const [book] = await t.db.select().from(s.books).where(eq(s.books.slug, slug));
    await saveChapters(t.db, book.id, [{ title: 'الأول', text: words(1250) }]); // 5 pages each
  }
  for (const id of ['reader', 'empty']) await t.db.insert(s.user).values({ id, name: id, email: `${id}@example.com` });

  // reader: yesterday and today, three books, one finished.
  await recordProgress(t.db, 'reader', { slug: 'riyad-al-salihin', page: 2, counted: 3 }, daysAgo(1));
  await recordProgress(t.db, 'reader', { slug: 'tarikh-al-tabari', page: 5, counted: 2 }, daysAgo(1));
  await recordProgress(t.db, 'reader', { slug: 'kalila-wa-dimna', page: 3, counted: 4 }, NOW);
});
afterAll(async () => {
  await t.close();
});

describe('getMyLibrary', () => {
  test('«كمّل من حيث وقفت»: unfinished books, most recent first, with their place', async () => {
    const lib = await getMyLibrary(t.db, 'reader', NOW);
    expect(lib.continueReading.map((b) => [b.slug, b.page, b.pageCount])).toEqual([
      ['kalila-wa-dimna', 3, 5],
      ['riyad-al-salihin', 2, 5],
    ]);
    expect(lib.continueReading[0]).toMatchObject({ title: 'كليلة ودمنة', authorName: 'ابن المقفع', percent: 0.6 });
  });

  test('streak, today against the goal, and the last 7 days oldest first', async () => {
    const lib = await getMyLibrary(t.db, 'reader', NOW);
    expect(lib.streak).toEqual({ current: 2, longest: 2 });
    expect(lib.today).toEqual({ pages: 4, goal: 10 });
    expect(lib.week).toHaveLength(7);
    expect(lib.week[0]).toEqual({ day: '2026-12-04', pages: 0 });
    expect(lib.week.slice(-2)).toEqual([
      { day: '2026-12-09', pages: 5 },
      { day: '2026-12-10', pages: 4 },
    ]);
  });

  test('shelves and this year’s challenge', async () => {
    const lib = await getMyLibrary(t.db, 'reader', NOW);
    expect(lib.shelves.reading.map((b) => b.slug).sort()).toEqual(['kalila-wa-dimna', 'riyad-al-salihin']);
    expect(lib.shelves.finished.map((b) => b.slug)).toEqual(['tarikh-al-tabari']);
    expect(lib.shelves.want).toEqual([]);
    expect(lib.challenge).toEqual({ year: 2026, goal: null, finished: 1 });
  });

  test('a new reader gets empty, zeroed data', async () => {
    const lib = await getMyLibrary(t.db, 'empty', NOW);
    expect(lib.continueReading).toEqual([]);
    expect(lib.streak).toEqual({ current: 0, longest: 0 });
    expect(lib.today).toEqual({ pages: 0, goal: 10 });
    expect(lib.week.every((d) => d.pages === 0)).toBe(true);
    expect(lib.shelves).toEqual({ reading: [], finished: [], want: [], favorite: [] });
  });
});

describe('goals and shelves', () => {
  test('the daily goal and the yearly challenge are saved', async () => {
    await setDailyGoal(t.db, 'empty', 20);
    await setYearlyChallenge(t.db, 'empty', 12, NOW);
    const lib = await getMyLibrary(t.db, 'empty', NOW);
    expect(lib.today.goal).toBe(20);
    expect(lib.challenge).toEqual({ year: 2026, goal: 12, finished: 0 });
    // Changing one keeps the other.
    await setDailyGoal(t.db, 'empty', 5);
    expect((await getMyLibrary(t.db, 'empty', NOW)).challenge.goal).toBe(12);
  });

  test('last year’s challenge does not carry into a new year', async () => {
    const nextYear = new Date('2027-01-05T06:00:00Z');
    expect((await getMyLibrary(t.db, 'empty', nextYear)).challenge).toEqual({ year: 2027, goal: null, finished: 0 });
  });

  test('«أريد قراءته» and «المفضلة» toggle on and off', async () => {
    expect(await toggleShelf(t.db, 'empty', 'kalila-wa-dimna', 'favorite')).toBe(true);
    expect(await toggleShelf(t.db, 'empty', 'kalila-wa-dimna', 'want')).toBe(true);
    let lib = await getMyLibrary(t.db, 'empty', NOW);
    expect(lib.shelves.favorite.map((b) => b.slug)).toEqual(['kalila-wa-dimna']);
    expect(lib.shelves.want.map((b) => b.slug)).toEqual(['kalila-wa-dimna']);
    expect(await toggleShelf(t.db, 'empty', 'kalila-wa-dimna', 'favorite')).toBe(false);
    lib = await getMyLibrary(t.db, 'empty', NOW);
    expect(lib.shelves.favorite).toEqual([]);
  });

  test('an unknown or draft book cannot be shelved', async () => {
    expect(await toggleShelf(t.db, 'empty', 'no-such-book', 'favorite')).toBeNull();
  });
});

describe('bookShelves', () => {
  test('tells which personal shelves hold a book', async () => {
    const { bookShelves } = await import('@/lib/reading/library');
    await toggleShelf(t.db, 'reader', 'riyad-al-salihin', 'want');
    expect(await bookShelves(t.db, 'reader', 'riyad-al-salihin')).toEqual({ want: true, favorite: false });
    expect(await bookShelves(t.db, 'reader', 'kalila-wa-dimna')).toEqual({ want: false, favorite: false });
  });
});
