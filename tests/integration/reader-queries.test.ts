import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { eq } from 'drizzle-orm';
import { createTestDb, type TestDb } from '../helpers/test-db';
import * as s from '@/lib/db/schema';
import { seed } from '../../scripts/seed';
import { saveChapters } from '@/lib/reading/chapters';
import { getReadableBook, getReaderPage, readableBookSlugs } from '@/lib/reading/queries';

let t: TestDb;
// 50-word paragraphs: 600 words → 3 pages; 300 → 2. Each page's first word names it.
const text = (wordCount: number, tag: string) =>
  Array.from({ length: wordCount / 50 }, (_, p) => Array.from({ length: 50 }, (_, i) => `${tag}${p}_${i}`).join(' ')).join('\n\n');

beforeAll(async () => {
  t = await createTestDb();
  await seed(t.db);
  const [kalila] = await t.db.select().from(s.books).where(eq(s.books.slug, 'kalila-wa-dimna'));
  await saveChapters(t.db, kalila.id, [
    { title: 'باب الأسد والثور', text: text(600, 'أ') },
    { title: 'باب الحمامة المطوقة', text: text(300, 'ب') },
  ]);
  // A draft with text must stay invisible.
  const [author] = await t.db.select().from(s.authors).limit(1);
  const [section] = await t.db.select().from(s.sections).limit(1);
  const [draft] = await t.db
    .insert(s.books)
    .values({ slug: 'secret-draft', title: 'مسودة', authorId: author.id, sectionId: section.id, status: 'draft' })
    .returning();
  await saveChapters(t.db, draft.id, [{ title: 'فصل', text: text(300, 'س') }]);
});
afterAll(async () => {
  await t.close();
});

describe('getReadableBook', () => {
  test('returns a published book with text, its page count and table of contents', async () => {
    const book = await getReadableBook(t.db, 'kalila-wa-dimna');
    expect(book).toMatchObject({ slug: 'kalila-wa-dimna', title: 'كليلة ودمنة', authorName: 'ابن المقفع', pageCount: 5 });
    expect(book?.toc).toMatchObject([
      { position: 1, title: 'باب الأسد والثور', firstPage: 1, lastPage: 3 },
      { position: 2, title: 'باب الحمامة المطوقة', firstPage: 4, lastPage: 5 },
    ]);
  });

  test('a published book without text is not readable yet', async () => {
    expect(await getReadableBook(t.db, 'al-bukhala')).toBeNull();
  });

  test('a draft is never readable, even with text', async () => {
    expect(await getReadableBook(t.db, 'secret-draft')).toBeNull();
  });
});

describe('getReaderPage', () => {
  test('page 4 is the first page of chapter 2', async () => {
    const result = await getReaderPage(t.db, 'kalila-wa-dimna', 4);
    expect(result?.chapter).toMatchObject({ position: 2, title: 'باب الحمامة المطوقة', firstPage: 4, lastPage: 5 });
    expect(result?.page).toBe(4);
    expect(result?.text.startsWith('ب0_0 ')).toBe(true);
  });

  test('the last page of chapter 1 is its own text', async () => {
    const result = await getReaderPage(t.db, 'kalila-wa-dimna', 3);
    expect(result?.chapter.position).toBe(1);
    expect(result?.text.startsWith('أ10_0 ')).toBe(true);
  });

  test.each([0, 6, -1, Number.NaN, 1.5, Number.POSITIVE_INFINITY])('page %s is not a page (Review Focus 1)', async (page) => {
    expect(await getReaderPage(t.db, 'kalila-wa-dimna', page)).toBeNull();
  });

  test('drafts and unknown books have no pages', async () => {
    expect(await getReaderPage(t.db, 'secret-draft', 1)).toBeNull();
    expect(await getReaderPage(t.db, 'no-such-book', 1)).toBeNull();
  });
});

describe('readableBookSlugs', () => {
  test('lists only published books that have text', async () => {
    expect(await readableBookSlugs(t.db)).toEqual(['kalila-wa-dimna']);
  });
});
