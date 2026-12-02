import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { asc, eq, sql } from 'drizzle-orm';
import { createTestDb, type TestDb } from '../helpers/test-db';
import * as s from '@/lib/db/schema';
import { seed } from '../../scripts/seed';
import { saveChapters } from '@/lib/reading/chapters';
import { searchTextFor } from '@/lib/library/search-text';

let t: TestDb;

beforeEach(async () => {
  t = await createTestDb();
});
afterEach(async () => {
  await t.close();
});

async function countRows() {
  const [row] = await t.db
    .select({
      sections: sql<number>`(select count(*)::int from ${s.sections})`,
      authors: sql<number>`(select count(*)::int from ${s.authors})`,
      books: sql<number>`(select count(*)::int from ${s.books})`,
      search: sql<number>`(select count(*)::int from ${s.bookSearch})`,
    })
    .from(sql`(select 1) as one`);
  return row;
}

describe('searchTextFor', () => {
  test('joins title, author, description and section, then normalises', () => {
    expect(
      searchTextFor({ title: 'مقدمة ابن خلدون', author: 'ابن خلدون', description: 'كتابٌ في العُمران', section: 'العلم والفكر' }),
    ).toBe('مقدمه ابن خلدون ابن خلدون كتاب في العمران العلم والفكر');
  });
});

describe('seed', () => {
  test('creates the eight sections, at least 14 authors and 16 published books', async () => {
    const result = await seed(t.db);
    expect(result.sections).toBe(8);
    expect(result.books).toBe(16);
    expect(result.authors).toBeGreaterThanOrEqual(14);

    const counts = await countRows();
    expect(counts).toEqual({ sections: 8, authors: result.authors, books: 16, search: 16 });
  });

  test('section slugs are exactly the eight of spec §5, in order, each with its own colour', async () => {
    await seed(t.db);
    const rows = await t.db.select().from(s.sections).orderBy(asc(s.sections.sortOrder));
    expect(rows.map((r) => r.slug)).toEqual([
      'seerah',
      'religious-culture',
      'islamic-history',
      'arab-history',
      'epics',
      'literature',
      'travels',
      'science-thought',
    ]);
    expect(rows.map((r) => r.sortOrder)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(new Set(rows.map((r) => r.coverColor)).size).toBe(8);
    for (const r of rows) {
      expect(r.name).not.toBe('');
      expect(r.rule).not.toBe('');
    }
  });

  test('every section gets exactly two published sample books with no text yet', async () => {
    await seed(t.db);
    const perSection = await t.db
      .select({ sectionId: s.books.sectionId, n: sql<number>`count(*)::int` })
      .from(s.books)
      .groupBy(s.books.sectionId);
    expect(perSection).toHaveLength(8);
    expect(perSection.every((r) => r.n === 2)).toBe(true);

    const books = await t.db.select().from(s.books);
    for (const b of books) {
      expect(b.status).toBe('published');
      expect(b.publishedAt).not.toBeNull();
      expect(b.sourceName).toBe('قريبًا');
      expect(b.pageCount).toBe(0);
      expect(b.description.length).toBeGreaterThan(40);
    }
  });

  test('running it twice leaves the counts unchanged', async () => {
    const first = await seed(t.db);
    const second = await seed(t.db);
    expect(second).toEqual(first);
    expect(await countRows()).toEqual({ sections: 8, authors: first.authors, books: 16, search: 16 });
  });

  test('every book has a book_search row equal to searchTextFor(...)', async () => {
    await seed(t.db);
    const rows = await t.db
      .select({
        title: s.books.title,
        author: s.authors.name,
        description: s.books.description,
        section: s.sections.name,
        normalized: s.bookSearch.normalizedText,
      })
      .from(s.books)
      .innerJoin(s.authors, eq(s.books.authorId, s.authors.id))
      .innerJoin(s.sections, eq(s.books.sectionId, s.sections.id))
      .leftJoin(s.bookSearch, eq(s.bookSearch.bookId, s.books.id));
    expect(rows).toHaveLength(16);
    for (const r of rows) {
      expect(r.normalized).toBe(searchTextFor(r));
    }
  });

  test('a book that already has text keeps its pages, source and status when the seed runs again', async () => {
    await seed(t.db);
    const [kalila] = await t.db.select().from(s.books).where(eq(s.books.slug, 'kalila-wa-dimna'));
    const { pageCount } = await saveChapters(t.db, kalila.id, [{ title: 'باب', text: 'كلمة '.repeat(600) }]);
    await t.db.update(s.books).set({ sourceName: 'ويكي مصدر', status: 'draft' }).where(eq(s.books.id, kalila.id));

    await seed(t.db);
    const [after] = await t.db.select().from(s.books).where(eq(s.books.id, kalila.id));
    expect(after).toMatchObject({ pageCount, sourceName: 'ويكي مصدر', status: 'draft' });
    expect(pageCount).toBeGreaterThan(0);
    expect(await t.db.select().from(s.chapters).where(eq(s.chapters.bookId, kalila.id))).toHaveLength(1);
  });

  test('without sample books it writes the 8 sections and the authors only', async () => {
    const result = await seed(t.db, { sampleBooks: false });
    expect(result.books).toBe(0);
    const counts = await countRows();
    expect(counts).toEqual({ sections: 8, authors: result.authors, books: 0, search: 0 });
  });

  test('a re-run rewrites a stale book_search row', async () => {
    await seed(t.db);
    await t.db.update(s.bookSearch).set({ normalizedText: 'قديم' });
    await seed(t.db);
    const stale = await t.db.select().from(s.bookSearch).where(eq(s.bookSearch.normalizedText, 'قديم'));
    expect(stale).toHaveLength(0);
  });
});
