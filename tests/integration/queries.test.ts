import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { eq } from 'drizzle-orm';
import { createTestDb, type TestDb } from '../helpers/test-db';
import * as s from '@/lib/db/schema';
import { seed } from '../../scripts/seed';
import {
  BOOKS_PER_PAGE,
  featuredBooks,
  getBook,
  getSection,
  getSectionBooks,
  listSections,
  publishedBookSlugs,
  relatedBooks,
} from '@/lib/library/queries';

let t: TestDb;

beforeEach(async () => {
  t = await createTestDb();
  await seed(t.db);
});
afterEach(async () => {
  await t.close();
});

async function sectionId(slug: string) {
  const section = await getSection(t.db, slug);
  if (!section) throw new Error(`no section ${slug}`);
  return section.id;
}

/** Adds `n` extra books to a section with the given status. */
async function addBooks(sectionSlug: string, n: number, status: 'draft' | 'published' | 'hidden') {
  const [author] = await t.db.select().from(s.authors).limit(1);
  const id = await sectionId(sectionSlug);
  await t.db.insert(s.books).values(
    Array.from({ length: n }, (_, i) => ({
      slug: `${status}-${sectionSlug}-${i}`,
      title: `كتاب ${status} ${i}`,
      authorId: author.id,
      sectionId: id,
      status,
      publishedAt: status === 'published' ? new Date(Date.UTC(2027, 0, 1, 0, i)) : null,
    })),
  );
}

describe('listSections', () => {
  test('returns the eight sections in order, each counting its published books', async () => {
    const sections = await listSections(t.db);
    expect(sections.map((x) => x.slug)).toEqual([
      'seerah',
      'religious-culture',
      'islamic-history',
      'arab-history',
      'epics',
      'literature',
      'travels',
      'science-thought',
    ]);
    expect(sections.every((x) => x.bookCount === 2)).toBe(true);
  });

  test('drafts and hidden books are not counted', async () => {
    await addBooks('seerah', 1, 'draft');
    await addBooks('seerah', 1, 'hidden');
    const seerah = (await listSections(t.db)).find((x) => x.slug === 'seerah');
    expect(seerah?.bookCount).toBe(2);
  });
});

describe('getSection', () => {
  test('finds a section by slug, with its published count', async () => {
    const section = await getSection(t.db, 'travels');
    expect(section).toMatchObject({ slug: 'travels', name: 'الرحلات والجغرافيا', bookCount: 2 });
  });

  test('returns null for an unknown slug', async () => {
    expect(await getSection(t.db, 'no-such-section')).toBeNull();
  });
});

describe('getBook', () => {
  test('returns a published book with its author, section and source', async () => {
    const book = await getBook(t.db, 'muqaddimat-ibn-khaldun');
    expect(book).toMatchObject({
      slug: 'muqaddimat-ibn-khaldun',
      title: 'مقدمة ابن خلدون',
      authorName: 'ابن خلدون',
      sectionSlug: 'science-thought',
      sectionName: 'العلم والفكر في الحضارة الإسلامية',
      coverColor: '#3B4A6B',
      sourceName: 'قريبًا',
      pageCount: 0,
      author: { slug: 'ibn-khaldun', deathYearHijri: 808, deathYearGregorian: 1406 },
    });
    expect(book?.description.length).toBeGreaterThan(0);
  });

  test('a draft or hidden book slug returns null (Review Focus 3)', async () => {
    await addBooks('seerah', 1, 'draft');
    await addBooks('seerah', 1, 'hidden');
    expect(await getBook(t.db, 'draft-seerah-0')).toBeNull();
    expect(await getBook(t.db, 'hidden-seerah-0')).toBeNull();
  });

  test('unpublishing a seeded book hides it', async () => {
    await t.db.update(s.books).set({ status: 'hidden' }).where(eq(s.books.slug, 'al-bukhala'));
    expect(await getBook(t.db, 'al-bukhala')).toBeNull();
  });

  test('returns null for an unknown slug', async () => {
    expect(await getBook(t.db, 'no-such-book')).toBeNull();
  });
});

describe('getSectionBooks', () => {
  test('shows twelve published books per page, newest first, and skips drafts', async () => {
    await addBooks('epics', 13, 'published');
    await addBooks('epics', 3, 'draft');
    const id = await sectionId('epics');

    const first = await getSectionBooks(t.db, id, 1);
    expect(BOOKS_PER_PAGE).toBe(12);
    expect(first).toMatchObject({ page: 1, pages: 2 });
    expect(first.books).toHaveLength(12);
    expect(first.books[0].slug).toBe('published-epics-12');

    const second = await getSectionBooks(t.db, id, 2);
    expect(second.books).toHaveLength(3);
    const all = [...first.books, ...second.books];
    expect(new Set(all.map((b) => b.slug)).size).toBe(15);
    expect(all.some((b) => b.slug.startsWith('draft-'))).toBe(false);
  });

  test.each([
    ['0', 0, 1],
    ['negative', -3, 1],
    ['NaN', Number.NaN, 1],
    ['a fraction', 1.7, 1],
    ['999', 999, 2],
    ['Infinity', Number.POSITIVE_INFINITY, 2],
  ])('page %s clamps into range (Review Focus 5)', async (_label, page, expected) => {
    await addBooks('epics', 13, 'published');
    const result = await getSectionBooks(t.db, await sectionId('epics'), page);
    expect(result.page).toBe(expected);
    expect(result.pages).toBe(2);
    expect(result.books.length).toBeGreaterThan(0);
  });

  test('a section with no published books has one empty page', async () => {
    await t.db.update(s.books).set({ status: 'draft' });
    const result = await getSectionBooks(t.db, await sectionId('travels'), 5);
    expect(result).toEqual({ books: [], page: 1, pages: 1 });
  });

  test('cards carry what the grid needs and nothing more', async () => {
    const { books } = await getSectionBooks(t.db, await sectionId('literature'), 1);
    expect(Object.keys(books[0]).sort()).toEqual(
      ['authorName', 'coverColor', 'sectionName', 'sectionSlug', 'slug', 'title'].sort(),
    );
  });
});

describe('relatedBooks', () => {
  test('returns other published books from the same section only', async () => {
    await addBooks('travels', 5, 'published');
    await addBooks('travels', 2, 'draft');
    const book = await getBook(t.db, 'rihlat-ibn-jubayr');
    if (!book) throw new Error('missing book');

    const related = await relatedBooks(t.db, book);
    expect(related).toHaveLength(4);
    expect(related.every((b) => b.sectionSlug === 'travels')).toBe(true);
    expect(related.some((b) => b.slug === book.slug)).toBe(false);
    expect(related.some((b) => b.slug.startsWith('draft-'))).toBe(false);

    expect(await relatedBooks(t.db, book, 2)).toHaveLength(2);
  });
});

describe('publishedBookSlugs', () => {
  test('lists every published slug and no drafts or hidden books', async () => {
    await addBooks('seerah', 1, 'draft');
    await addBooks('seerah', 1, 'hidden');
    const slugs = await publishedBookSlugs(t.db);
    expect(slugs).toHaveLength(16);
    expect(slugs).toContain('kalila-wa-dimna');
    expect(slugs.some((slug) => slug.startsWith('draft-') || slug.startsWith('hidden-'))).toBe(false);
  });
});

describe('featuredBooks', () => {
  test('returns the newest published books first, eight by default', async () => {
    const featured = await featuredBooks(t.db);
    expect(featured).toHaveLength(8);
    expect(featured[0].slug).toBe('hayy-ibn-yaqzan');
    expect(await featuredBooks(t.db, 3)).toHaveLength(3);
  });

  test('never includes drafts, even brand-new ones', async () => {
    await addBooks('seerah', 2, 'draft');
    const featured = await featuredBooks(t.db, 20);
    expect(featured).toHaveLength(16);
    expect(featured.some((b) => b.slug.startsWith('draft-'))).toBe(false);
  });
});
