import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { eq, sql } from 'drizzle-orm';
import { createTestDb, type TestDb } from '../helpers/test-db';
import * as s from '@/lib/db/schema';

let t: TestDb;

beforeEach(async () => {
  t = await createTestDb();
});
afterEach(async () => {
  await t.close();
});

async function seed() {
  const [user] = await t.db.insert(s.user).values({ id: 'u1', name: 'علي', email: 'ali@example.com' }).returning();
  const [section] = await t.db.insert(s.sections).values({ slug: 'seerah', name: 'السيرة النبوية', rule: 'حياة النبي ﷺ' }).returning();
  const [author] = await t.db.insert(s.authors).values({ slug: 'ibn-hisham', name: 'ابن هشام' }).returning();
  const [book] = await t.db
    .insert(s.books)
    .values({ slug: 'seerat-ibn-hisham', title: 'سيرة ابن هشام', authorId: author.id, sectionId: section.id })
    .returning();
  return { user, section, author, book };
}

describe('library schema', () => {
  test('book slugs are unique', async () => {
    const { author, section } = await seed();
    await expect(
      t.db.insert(s.books).values({ slug: 'seerat-ibn-hisham', title: 'نسخة ثانية', authorId: author.id, sectionId: section.id }),
    ).rejects.toThrow();
  });

  test('new books start as drafts', async () => {
    const { book } = await seed();
    expect(book.status).toBe('draft');
  });

  test('one reading_progress row per user and book', async () => {
    const { user, book } = await seed();
    await t.db.insert(s.readingProgress).values({ userId: user.id, bookId: book.id, page: 3 });
    await expect(t.db.insert(s.readingProgress).values({ userId: user.id, bookId: book.id, page: 9 })).rejects.toThrow();
  });

  test('a book may sit on two shelves but not twice on the same shelf', async () => {
    const { user, book } = await seed();
    await t.db.insert(s.shelfItems).values({ userId: user.id, bookId: book.id, shelf: 'reading' });
    await t.db.insert(s.shelfItems).values({ userId: user.id, bookId: book.id, shelf: 'favorite' });
    await expect(t.db.insert(s.shelfItems).values({ userId: user.id, bookId: book.id, shelf: 'reading' })).rejects.toThrow();
  });

  test('daily_activity is one row per user per day, stored as a date', async () => {
    const { user } = await seed();
    await t.db.insert(s.dailyActivity).values({ userId: user.id, day: '2026-12-01', pagesRead: 4 });
    await expect(t.db.insert(s.dailyActivity).values({ userId: user.id, day: '2026-12-01', pagesRead: 1 })).rejects.toThrow();
    const type = await t.db.execute(
      sql`select data_type from information_schema.columns where table_name = 'daily_activity' and column_name = 'day'`,
    );
    expect(type.rows[0]).toMatchObject({ data_type: 'date' });
  });

  test('deleting a user removes their progress, shelves and activity', async () => {
    const { user, book } = await seed();
    await t.db.insert(s.readingProgress).values({ userId: user.id, bookId: book.id, page: 3 });
    await t.db.insert(s.shelfItems).values({ userId: user.id, bookId: book.id, shelf: 'want' });
    await t.db.insert(s.dailyActivity).values({ userId: user.id, day: '2026-12-01', pagesRead: 2 });
    await t.db.delete(s.user).where(eq(s.user.id, user.id));
    expect(await t.db.select().from(s.readingProgress)).toHaveLength(0);
    expect(await t.db.select().from(s.shelfItems)).toHaveLength(0);
    expect(await t.db.select().from(s.dailyActivity)).toHaveLength(0);
  });

  test('pg_trgm is enabled by the migrations', async () => {
    const res = await t.db.execute(sql`select similarity('كان', 'كان يا ما كان') as score`);
    expect(Number((res.rows[0] as { score: number }).score)).toBeGreaterThan(0);
  });

  test('book_search.normalized_text has a GIN trigram index', async () => {
    const res = await t.db.execute(sql`select indexdef from pg_indexes where tablename = 'book_search'`);
    const defs = res.rows.map((r) => (r as { indexdef: string }).indexdef).join('\n');
    expect(defs).toMatch(/USING gin \(normalized_text gin_trgm_ops\)/);
  });
});
