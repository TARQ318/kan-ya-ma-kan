import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { and, eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { riyadhDay } from '@/lib/reading/day';
import { createTestDb, type TestDb } from '../helpers/test-db';
import * as s from '@/lib/db/schema';
import { seed } from '../../scripts/seed';
import { saveChapters } from '@/lib/reading/chapters';
import { guestImportSchema, importGuestProgress } from '@/lib/reading/import';
import { recordProgress } from '@/lib/reading/progress';

let t: TestDb;
let bookId: number;
const NOW = new Date('2026-12-10T09:00:00Z');
const words = (n: number) => Array.from({ length: n }, (_, i) => `كلمة${i}`).join(' ');

const progressOf = async (userId: string) =>
  (await t.db.select().from(s.readingProgress).where(and(eq(s.readingProgress.userId, userId), eq(s.readingProgress.bookId, bookId))))[0];
const daysOf = async (userId: string) =>
  (await t.db.select({ day: s.dailyActivity.day, pages: s.dailyActivity.pagesRead }).from(s.dailyActivity).where(eq(s.dailyActivity.userId, userId))).sort((a, b) =>
    a.day.localeCompare(b.day),
  );
const shelvesOf = async (userId: string) =>
  (await t.db.select({ shelf: s.shelfItems.shelf }).from(s.shelfItems).where(eq(s.shelfItems.userId, userId))).map((r) => r.shelf).sort();

beforeAll(async () => {
  t = await createTestDb();
  await seed(t.db);
  const [kalila] = await t.db.select().from(s.books).where(eq(s.books.slug, 'kalila-wa-dimna'));
  bookId = kalila.id;
  await saveChapters(t.db, bookId, [{ title: 'الأول', text: words(1250) }]); // 5 pages
  for (const id of ['u1', 'u2', 'u3']) await t.db.insert(s.user).values({ id, name: id, email: `${id}@example.com` });
});
afterAll(async () => {
  await t.close();
});

describe('importGuestProgress', () => {
  test('merges: the furthest page per book, and the most pages per day', async () => {
    await recordProgress(t.db, 'u1', { slug: 'kalila-wa-dimna', page: 2, counted: 4 }, NOW); // 2026-12-10: 4 pages
    const result = await importGuestProgress(
      t.db,
      'u1',
      {
        books: [
          { slug: 'kalila-wa-dimna', page: 3 },
          { slug: 'no-such-book', page: 9 },
          { slug: 'riyad-al-salihin', page: 1 }, // no text yet
        ],
        days: [
          { day: '2026-12-09', pages: 6 },
          { day: '2026-12-10', pages: 1 },
        ],
      },
      NOW,
    );
    expect(result).toEqual({ books: 1, days: 2 });
    expect((await progressOf('u1')).page).toBe(3);
    expect(await daysOf('u1')).toEqual([
      { day: '2026-12-09', pages: 6 },
      { day: '2026-12-10', pages: 4 },
    ]);
    expect(await shelvesOf('u1')).toEqual(['reading']);
  });

  test('an account further along keeps its place', async () => {
    await recordProgress(t.db, 'u2', { slug: 'kalila-wa-dimna', page: 4, counted: 0 }, NOW);
    await importGuestProgress(t.db, 'u2', { books: [{ slug: 'kalila-wa-dimna', page: 1 }], days: [] }, NOW);
    expect((await progressOf('u2')).page).toBe(4);
  });

  test('importing twice changes nothing the second time (Review Focus 5)', async () => {
    const data = { books: [{ slug: 'kalila-wa-dimna', page: 5 }], days: [{ day: '2026-12-08', pages: 3 }] };
    await importGuestProgress(t.db, 'u3', data, NOW);
    const first = { progress: (await progressOf('u3')).page, days: await daysOf('u3'), shelves: await shelvesOf('u3') };
    await importGuestProgress(t.db, 'u3', data, NOW);
    expect({ progress: (await progressOf('u3')).page, days: await daysOf('u3'), shelves: await shelvesOf('u3') }).toEqual(first);
    expect(first.shelves).toEqual(['finished']);
  });

  test('the database work does not grow with what the browser sends (security audit run-1)', async () => {
    let statements = 0;
    const counted = drizzle(t.client, { schema: s, logger: { logQuery: () => void (statements += 1) } });
    const days = Array.from({ length: 732 }, (_, i) => ({ day: riyadhDay(new Date(NOW.getTime() - i * 86_400_000)), pages: 1 }));
    const books = [{ slug: 'kalila-wa-dimna', page: 2 }, ...Array.from({ length: 499 }, (_, i) => ({ slug: `no-such-${i}`, page: 1 }))];
    await t.db.insert(s.user).values({ id: 'u4', name: 'u4', email: 'u4@example.com' });
    await importGuestProgress(counted, 'u4', { books, days }, NOW);
    expect(statements).toBeLessThan(20);
    expect((await daysOf('u4')).length).toBe(732);
    expect((await progressOf('u4')).page).toBe(2);
  });
});

describe('guestImportSchema', () => {
  const parse = (data: unknown) => guestImportSchema(NOW).safeParse(data).success;
  const ok = { books: [{ slug: 'kalila-wa-dimna', page: 3 }], days: [{ day: '2026-12-10', pages: 2 }] };

  test('accepts ordinary guest data, and tomorrow (a Riyadh evening)', () => {
    expect(parse(ok)).toBe(true);
    expect(parse({ ...ok, days: [{ day: '2026-12-11', pages: 1 }] })).toBe(true);
  });

  test('rejects days too old or in the future, and silly numbers', () => {
    expect(parse({ ...ok, days: [{ day: '2023-12-10', pages: 1 }] })).toBe(false);
    expect(parse({ ...ok, days: [{ day: '2026-12-12', pages: 1 }] })).toBe(false);
    expect(parse({ ...ok, days: [{ day: '2026-12-10', pages: 0 }] })).toBe(false);
    expect(parse({ ...ok, days: [{ day: '2026-12-10', pages: 1001 }] })).toBe(false);
    expect(parse({ ...ok, days: [{ day: 'yesterday', pages: 1 }] })).toBe(false);
    expect(parse({ ...ok, days: [{ day: '2026-02-30', pages: 1 }] })).toBe(false); // not a calendar day
    expect(parse({ ...ok, books: [{ slug: 'x', page: 0 }] })).toBe(false);
  });

  test('caps the size: 500 books and 800 days', () => {
    expect(parse({ books: Array.from({ length: 501 }, (_, i) => ({ slug: `b${i}`, page: 1 })), days: [] })).toBe(false);
    expect(parse({ books: [], days: Array.from({ length: 801 }, () => ({ day: '2026-12-10', pages: 1 })) })).toBe(false);
  });
});
