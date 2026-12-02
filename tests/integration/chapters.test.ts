import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { asc, eq } from 'drizzle-orm';
import { createTestDb, type TestDb } from '../helpers/test-db';
import * as s from '@/lib/db/schema';
import { seed } from '../../scripts/seed';
import { saveChapters } from '@/lib/reading/chapters';

let t: TestDb;
beforeEach(async () => {
  t = await createTestDb();
  await seed(t.db);
});
afterEach(async () => {
  await t.close();
});

// 50-word paragraphs: 600 words → pages of 250, 250, 100; 300 words → 250, 50.
const text = (wordCount: number) =>
  Array.from({ length: wordCount / 50 }, (_, p) => Array.from({ length: 50 }, (_, i) => `ك${p}_${i}`).join(' ')).join('\n\n');

async function bookId(slug: string) {
  const [book] = await t.db.select().from(s.books).where(eq(s.books.slug, slug));
  return book.id;
}

describe('saveChapters', () => {
  test('numbers pages across chapters and sets the book page count', async () => {
    const id = await bookId('kalila-wa-dimna');
    const result = await saveChapters(t.db, id, [
      { title: 'باب الأسد والثور', text: text(600) },
      { title: 'باب الحمامة المطوقة', text: text(300) },
    ]);
    expect(result).toEqual({ pageCount: 5 });

    const chapters = await t.db.select().from(s.chapters).where(eq(s.chapters.bookId, id)).orderBy(asc(s.chapters.position));
    expect(chapters.map((c) => [c.position, c.title, c.firstPage, c.lastPage, c.textKey])).toEqual([
      [1, 'باب الأسد والثور', 1, 3, null],
      [2, 'باب الحمامة المطوقة', 4, 5, null],
    ]);
    const [texts] = await t.db.select().from(s.chapterTexts).where(eq(s.chapterTexts.chapterId, chapters[1].id));
    expect(texts.pages).toHaveLength(2);

    const [book] = await t.db.select().from(s.books).where(eq(s.books.id, id));
    expect(book.pageCount).toBe(5);
  });

  test('saving again replaces the chapters and their texts', async () => {
    const id = await bookId('kalila-wa-dimna');
    await saveChapters(t.db, id, [
      { title: 'أ', text: text(300) },
      { title: 'ب', text: text(300) },
    ]);
    await saveChapters(t.db, id, [{ title: 'ج', text: text(300) }]);
    expect(await t.db.select().from(s.chapters).where(eq(s.chapters.bookId, id))).toHaveLength(1);
    expect(await t.db.select().from(s.chapterTexts)).toHaveLength(1);
  });

  test('a chapter with no text is refused, and nothing is written', async () => {
    const id = await bookId('kalila-wa-dimna');
    await expect(saveChapters(t.db, id, [{ title: 'فارغ', text: '   ' }])).rejects.toThrow();
    expect(await t.db.select().from(s.chapters)).toHaveLength(0);
  });
});
