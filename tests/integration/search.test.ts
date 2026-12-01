import { afterAll, afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import { eq } from 'drizzle-orm';
import { createTestDb, type TestDb } from '../helpers/test-db';
import * as s from '@/lib/db/schema';
import { seed } from '../../scripts/seed';
import { searchBooks } from '@/lib/library/search';
import { searchTextFor } from '@/lib/library/search-text';

// One seeded database for the whole file: every test only reads, except the draft test,
// which removes what it adds.
let t: TestDb;
beforeAll(async () => {
  t = await createTestDb();
  await seed(t.db);
});
afterAll(async () => {
  await t.close();
});
afterEach(() => {
  vi.restoreAllMocks();
});

const titles = async (q: string) => (await searchBooks(t.db, q)).map((b) => b.title);

describe('searchBooks (Review Focus 1)', () => {
  test('ta marbuta written as ha: «مقدمه ابن خلدون» finds «مقدمة ابن خلدون» first', async () => {
    expect((await titles('مقدمه ابن خلدون'))[0]).toBe('مقدمة ابن خلدون');
  });

  test('«ابن بطوطه» finds Ibn Battuta’s journey', async () => {
    expect(await titles('ابن بطوطه')).toContain('تحفة النظار في غرائب الأمصار وعجائب الأسفار');
  });

  test('a partial word: «كليله» finds «كليلة ودمنة»', async () => {
    expect((await titles('كليله'))[0]).toBe('كليلة ودمنة');
  });

  test('a typo still finds it: «كليلة ودمنا»', async () => {
    expect(await titles('كليلة ودمنا')).toContain('كليلة ودمنة');
  });

  test('hamza and diacritics don’t matter: «الْجاحِظ» and «الجاحظ» give the same books', async () => {
    const plain = await titles('الجاحظ');
    expect(plain).toContain('البخلاء');
    expect(await titles('الْجاحِظ')).toEqual(plain);
    expect(await titles('احياء')).toEqual(await titles('إحياء'));
  });

  test('searching by section name finds that section’s books', async () => {
    expect(await titles('الرحلات')).toEqual(expect.arrayContaining(['رحلة ابن جبير']));
  });

  test('only results close to the best one: no noise from shared words like «ابن» or «ال»', async () => {
    expect(await titles('الجاحظ')).toEqual(['البخلاء']);
    expect(await titles('ابن خلدون')).toEqual(['مقدمة ابن خلدون']);
    expect(await titles('رحله ابن بطوطه')).toEqual(['تحفة النظار في غرائب الأمصار وعجائب الأسفار', 'رحلة ابن جبير']);
  });

  test('an unrelated word finds nothing', async () => {
    expect(await titles('حاسوب')).toEqual([]);
  });

  test('returns at most `limit` cards', async () => {
    expect((await searchBooks(t.db, 'ابن', 3)).length).toBeLessThanOrEqual(3);
  });
});

describe('short and empty queries (Review Focus 2)', () => {
  test.each(['', '   ', 'ا', 'أَ', 'ــ'])('%j returns [] without touching the database', async (q) => {
    const spy = vi.spyOn(t.db, 'select');
    expect(await searchBooks(t.db, q)).toEqual([]);
    expect(spy).not.toHaveBeenCalled();
  });

  test('a very long query is cut to 100 characters and still works', async () => {
    const long = `ابن خلدون ${'ز'.repeat(5000)}`;
    await expect(searchBooks(t.db, long)).resolves.toBeInstanceOf(Array);
  });

  test('SQL-looking input is just text', async () => {
    await expect(searchBooks(t.db, "'; drop table books; --")).resolves.toEqual([]);
    expect((await t.db.select().from(s.books)).length).toBe(16);
  });
});

describe('drafts (Review Focus 3)', () => {
  test('a draft never appears, even when its title matches exactly', async () => {
    const [author] = await t.db.select().from(s.authors).limit(1);
    const [section] = await t.db.select().from(s.sections).limit(1);
    const title = 'مسودة اختبار سرية';
    const [draft] = await t.db
      .insert(s.books)
      .values({ slug: 'secret-draft', title, authorId: author.id, sectionId: section.id, status: 'draft' })
      .returning();
    await t.db.insert(s.bookSearch).values({
      bookId: draft.id,
      normalizedText: searchTextFor({ title, author: author.name, description: '', section: section.name }),
    });
    try {
      expect(await titles(title)).not.toContain(title);
    } finally {
      await t.db.delete(s.books).where(eq(s.books.id, draft.id));
    }
  });
});
