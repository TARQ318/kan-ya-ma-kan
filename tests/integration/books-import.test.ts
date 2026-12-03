import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { asc, eq } from 'drizzle-orm';
import { createTestDb, type TestDb } from '../helpers/test-db';
import * as s from '@/lib/db/schema';
import { seed } from '../../scripts/seed';
import { buildChapters } from '../../scripts/books/build';
import type { CatalogBook } from '../../scripts/books/catalog';
import { catalogTable, importBook, LICENSE, SOURCE_NAME } from '../../scripts/books/import';
import { parseTanzil } from '../../scripts/books/quran';
import { pageUrl, type Wikisource } from '../../scripts/books/wikisource';
import { searchTextFor } from '@/lib/library/search-text';

let t: TestDb;
beforeEach(async () => {
  t = await createTestDb();
  await seed(t.db, { sampleBooks: false });
});
afterEach(async () => {
  await t.close();
});

const NOW = new Date('2026-12-02T12:00:00Z');
const para = (n: number, w = 'كلمة') => `<p>${Array.from({ length: n }, () => w).join(' ')}</p>`;

/** A Wikisource stand-in that serves fixed pages. */
function fakeWs(pages: Record<string, string>, links: Record<string, string[]> = {}): Wikisource {
  return {
    page: async (title) => {
      if (!(title in pages)) throw new Error(`الصفحة غير موجودة في ويكي مصدر: ${title}`);
      return { title, html: pages[title] };
    },
    indexLinks: async (title) => links[title] ?? [],
  };
}

const AUTHOR = { slug: 'al-jahiz', name: 'الجاحظ', deathYearHijri: 255, deathYearGregorian: 869, bio: 'أديب البصرة.' };
const book = (over: Partial<CatalogBook> = {}): CatalogBook => ({
  slug: 'al-bukhala',
  title: 'البخلاء',
  section: 'literature',
  description: 'نوادر البخلاء وأخبارهم بقلم الجاحظ الساخر.',
  approved: false,
  author: AUTHOR,
  source: { kind: 'page', title: 'البخلاء', split: 2 },
  ...over,
});
const PAGES = { البخلاء: `<h2>المقدمة</h2>${para(300)}<h2>قصة أهل خراسان</h2>${para(260)}` };

async function run(entry: CatalogBook, ws = fakeWs(PAGES)) {
  return importBook(t.db, entry, await buildChapters(entry.source, ws), NOW);
}
const bookRow = async (slug: string) => (await t.db.select().from(s.books).where(eq(s.books.slug, slug)))[0];
const chaptersOf = (id: number) => t.db.select().from(s.chapters).where(eq(s.chapters.bookId, id)).orderBy(asc(s.chapters.position));

describe('importBook', () => {
  test('a new book is saved as a draft with its chapters, pages, source, licence and search row', async () => {
    const result = await run(book());
    expect(result).toEqual({ slug: 'al-bukhala', pageCount: 2, status: 'draft' });

    const row = await bookRow('al-bukhala');
    expect(row).toMatchObject({
      title: 'البخلاء',
      status: 'draft',
      publishedAt: null,
      pageCount: 2,
      sourceName: SOURCE_NAME,
      sourceUrl: pageUrl('البخلاء'),
      license: LICENSE,
      attributionText: 'نُقل النص من «البخلاء» في ويكي مصدر، ونُسّق للقراءة في «كان يا ما كان».',
    });
    expect((await chaptersOf(row.id)).map((c) => c.title)).toEqual(['المقدمة', 'قصة أهل خراسان']);
    const [search] = await t.db.select().from(s.bookSearch).where(eq(s.bookSearch.bookId, row.id));
    expect(search.normalizedText).toBe(
      searchTextFor({ title: 'البخلاء', author: 'الجاحظ', description: book().description, section: 'الأدب والحكمة' }),
    );
  });

  test('importing the same book twice changes nothing the second time', async () => {
    await run(book());
    const before = await bookRow('al-bukhala');
    const chaptersBefore = await chaptersOf(before.id);
    await run(book());
    const after = await bookRow('al-bukhala');
    expect({ ...after, updatedAt: null }).toEqual({ ...before, updatedAt: null });
    const chaptersAfter = await chaptersOf(after.id);
    const withoutId = (rows: typeof chaptersBefore) => rows.map((c) => ({ ...c, id: 0 }));
    expect(withoutId(chaptersAfter)).toEqual(withoutId(chaptersBefore));
    expect(await t.db.select().from(s.authors).where(eq(s.authors.slug, 'al-jahiz'))).toHaveLength(1);
  });

  test('an approved entry is published with publishedAt; a published book stays published even if its entry is not approved', async () => {
    expect((await run(book({ approved: true }))).status).toBe('published');
    expect((await bookRow('al-bukhala')).publishedAt).toEqual(NOW);
    expect((await run(book({ approved: false }))).status).toBe('published');
    expect((await bookRow('al-bukhala')).publishedAt).toEqual(NOW);
  });

  test('an unknown section slug fails before writing', async () => {
    await expect(run(book({ section: 'poetry' as CatalogBook['section'] }))).rejects.toThrow('قسم غير معروف: poetry');
    expect(await t.db.select().from(s.books)).toHaveLength(0);
    expect(await t.db.select().from(s.authors).where(eq(s.authors.slug, 'al-jahiz'))).toHaveLength(1); // from the seed only
  });
});

describe('buildChapters', () => {
  test('an index book: chapters follow the index order, titled by the last part of each page title', async () => {
    const ws = fakeWs(
      {
        'كليلة ودمنة/باب الأسد والثور': `<h2>باب الأسد والثور</h2>${para(40)}`,
        'كليلة ودمنة/باب مقدمة الكتاب': para(40),
      },
      { 'كليلة ودمنة': ['كليلة ودمنة/باب مقدمة الكتاب', 'كليلة ودمنة/باب الأسد والثور'] },
    );
    const built = await buildChapters({ kind: 'index', title: 'كليلة ودمنة' }, ws);
    expect(built.chapters.map((c) => c.title)).toEqual(['باب مقدمة الكتاب', 'باب الأسد والثور']);
    expect(built.chapters[1].text.startsWith('باب الأسد')).toBe(false); // the page's own title isn't repeated
    expect(built.sources).toEqual([{ title: 'كليلة ودمنة', url: pageUrl('كليلة ودمنة') }]);
    expect(built.warnings).toEqual([]);
  });

  test('a book in parts: each part is a chapter (or split at its headings), in the order given, with renames applied', async () => {
    const ws = fakeWs({
      'الزير سالم/الجزء الأول': para(40, 'أول'),
      'الزير سالم/الجزء الثاني': para(40, 'ثان'),
      'الزير سالم': `<h2>الجزاء الرابع</h2>${para(40, 'رابع')}<h2>الجزء الخامس</h2>${para(40, 'خامس')}`,
    });
    const built = await buildChapters(
      {
        kind: 'parts',
        title: 'الزير سالم',
        parts: [{ page: 'الزير سالم/الجزء الأول' }, { page: 'الزير سالم/الجزء الثاني' }, { page: 'الزير سالم', split: 2 }],
        rename: { 'الجزاء الرابع': 'الجزء الرابع' },
      },
      ws,
    );
    expect(built.chapters.map((c) => c.title)).toEqual(['الجزء الأول', 'الجزء الثاني', 'الجزء الرابع', 'الجزء الخامس']);
    expect(built.chapters[2].text).toBe(Array(40).fill('رابع').join(' '));
    expect(built.sources).toEqual([{ title: 'الزير سالم', url: pageUrl('الزير سالم') }]);
  });

  test('a part can carry its own title', async () => {
    const ws = fakeWs({ 'العقد الفريد/الجزء الرابع/15': para(40) });
    const built = await buildChapters(
      { kind: 'parts', title: 'العقد الفريد', parts: [{ page: 'العقد الفريد/الجزء الرابع/15', title: 'أيام العرب: القسم الأول' }] },
      ws,
    );
    expect(built.chapters.map((c) => c.title)).toEqual(['أيام العرب: القسم الأول']);
  });

  test('a page that opens by repeating its own title (with diacritics) does not repeat it in the chapter', async () => {
    const ws = fakeWs(
      { 'سيرة ابن هشام/المجلد الأول/ربيعة بن نصر وشق': `<p>رَبِيعَةُ بْنُ نَصْرٍ وَشِقٌّ</p>${para(40)}` },
      { 'سيرة ابن هشام/المجلد الأول': ['سيرة ابن هشام/المجلد الأول/ربيعة بن نصر وشق'] },
    );
    const built = await buildChapters({ kind: 'index', title: 'سيرة ابن هشام/المجلد الأول' }, ws);
    expect(built.chapters).toEqual([{ title: 'ربيعة بن نصر وشق', text: Array(40).fill('كلمة').join(' ') }]);
  });

  test('cutAt keeps each chapter up to a later commentary that starts with the marker', async () => {
    const ws = fakeWs({
      'الأربعون النووية': `<h3>الحديث الأول</h3><p>إنما الأعمال بالنيات</p><p>شرح وفوائد الحديث</p><p>شرح حديث</p>
        <h3>الحديث الثاني</h3><p>بينما نحن جلوس</p><p>شرح وفوائد الحديث: فائدة</p><p>شرح آخر</p>`,
    });
    const built = await buildChapters({ kind: 'page', title: 'الأربعون النووية', split: 3, cutAt: 'شرح وفوائد الحديث' }, ws);
    expect(built.chapters).toEqual([
      { title: 'الحديث الأول', text: 'إنما الأعمال بالنيات' },
      { title: 'الحديث الثاني', text: 'بينما نحن جلوس' },
    ]);
  });

  test('a page whose section titles are plain paragraphs is split at the titles given', async () => {
    const ws = fakeWs({ صفة: `<p>بسم الله</p><p>صفة اليمن</p>${para(40, 'يمن')}<p>أودية السراة</p>${para(40, 'واد')}` });
    const built = await buildChapters({ kind: 'page', title: 'صفة', headings: ['صفة اليمن', 'أودية السراة'] }, ws);
    expect(built.chapters.map((c) => c.title)).toEqual(['صفة اليمن', 'أودية السراة']); // the short opening joins the first chapter
    expect(built.chapters[1].text).toBe(Array(40).fill('واد').join(' '));
    await expect(buildChapters({ kind: 'page', title: 'صفة', headings: ['غائب'] }, ws)).rejects.toThrow('ما لقينا العنوان «غائب» في «صفة»');
  });

  test('a title can open a paragraph («قصة فلان: …») or follow a sentence inside one', async () => {
    const ws = fakeWs({
      البخلاء: `<p>${Array(40).fill('أول').join(' ')}. قصة ابن العقدى</p>${para(40, 'عقدي')}<p>قصة أحمد بن خلف: ومن طياب البخلاء ${Array(40).fill('أحمد').join(' ')}</p><p>${Array(40).fill('آخر').join(' ')}. رسالة أبي العاص ${Array(40).fill('عاص').join(' ')}</p>`,
    });
    const built = await buildChapters({ kind: 'page', title: 'البخلاء', headings: ['قصة ابن العقدى', 'قصة أحمد بن خلف', 'رسالة أبي العاص'] }, ws);
    expect(built.chapters.map((c) => c.title)).toEqual(['مقدمة', 'قصة ابن العقدى', 'قصة أحمد بن خلف', 'رسالة أبي العاص']);
    expect(built.chapters[2].text).toBe(`ومن طياب البخلاء ${Array(40).fill('أحمد').join(' ')}\n\n${Array(40).fill('آخر').join(' ')}.`);
    expect(built.chapters[3].text).toBe(Array(40).fill('عاص').join(' '));
  });

  test('fixes correct the source text, each where it is found exactly once', async () => {
    const ws = fakeWs({ البخلاء: `<h2>الأول</h2><p>قال {خير من أولئك} [القمر: 43] وسكت</p><h2>الثاني</h2>${para(5)}` });
    const built = await buildChapters(
      { kind: 'page', title: 'البخلاء', split: 2, fixes: [{ find: '{خير من أولئك}', replace: '{خير من أولئكم}', why: 'القمر 43' }] },
      ws,
    );
    expect(built.chapters[0].text).toBe('قال {خير من أولئكم} [القمر: 43] وسكت');
  });

  test('a fix that is not found, or found more than once, fails and names it', async () => {
    const ws = fakeWs({ البخلاء: `<h2>الأول</h2>${para(5)}<h2>الثاني</h2>${para(5)}` });
    const source = (find: string) => ({ kind: 'page' as const, title: 'البخلاء', split: 2 as const, fixes: [{ find, replace: 'x', why: '' }] });
    await expect(buildChapters(source('غائب'), ws)).rejects.toThrow('التصحيح «غائب» لقيناه 0 مرة');
    await expect(buildChapters(source('كلمة كلمة'), ws)).rejects.toThrow('التصحيح «كلمة كلمة» لقيناه 4 مرات');
  });

  test('a book that quotes the Qur’an says in its attribution that the ayahs were checked against Tanzil', async () => {
    const ws = fakeWs({ البخلاء: `<h2>الأول</h2><p>قال {أكفاركم خير من أولئكم} [القمر: 43]</p><h2>الثاني</h2>${para(5)}` });
    await run(book(), ws);
    expect((await bookRow('al-bukhala')).attributionText).toBe(
      'نُقل النص من «البخلاء» في ويكي مصدر، ونُسّق للقراءة في «كان يا ما كان». الآيات القرآنية مراجعة على مصحف مشروع تنزيل (tanzil.net).',
    );
  });

  test('repairQuranRefs rewrites each ayah reference from the verified text, dropping one it cannot confirm', async () => {
    const quran = parseTanzil('29|26|فآمن له لوط وقال إني مهاجر إلى ربي إنه هو العزيز الحكيم');
    const ws = fakeWs({ البخلاء: `<h2>الأول</h2><p>{إني مهاجر إلى ربي} [العنكبوت: 2] و{إني مسافر إلى ربي} [العنكبوت: 26]</p><h2>الثاني</h2>${para(5)}` });
    const built = await buildChapters({ kind: 'page', title: 'البخلاء', split: 2, repairQuranRefs: true }, ws, { quran });
    expect(built.chapters[0].text).toBe('{إني مهاجر إلى ربي} [العنكبوت: 26] و{إني مسافر إلى ربي}');
    expect(built.warnings.slice(0, 2)).toEqual(['«الأول»: شلنا مرجع ما تأكدنا منه: إني مسافر إلى ربي [العنكبوت: 26]', 'صححنا 1 مرجع آية من المصحف المدقق']);
  });

  test('an index with no pages of the book fails', async () => {
    await expect(buildChapters({ kind: 'index', title: 'المعلقات' }, fakeWs({}, { المعلقات: [] }))).rejects.toThrow(
      '«المعلقات»: الفهرس ما فيه روابط لصفحات الكتاب',
    );
  });

  const VOLUME_PAGES = {
    'معلقة امرئ القيس': '<div class="abyat-sdr">قفا نبك</div><div class="abyat-ajz">بسقط اللوى</div>',
    'العقد الفريد/الجزء الخامس': `<h2>أيام العرب</h2><h3>يوم البسوس</h3>${para(40, 'بسوس')}<h3>يوم داحس</h3>${para(40, 'داحس')}<h2>غير ذلك</h2>${para(5)}`,
  };

  test('a volume: one chapter per piece, in catalog order, each ending with its source line, and the attribution lists every work once', async () => {
    const entry = book({
      slug: 'volume',
      title: 'مجلد تجريبي',
      source: {
        kind: 'volume',
        pieces: [
          { title: 'يوم داحس والغبراء', page: 'العقد الفريد/الجزء الخامس', heading: 'يوم داحس', work: '«العقد الفريد» لابن عبد ربه' },
          { title: 'معلقة امرئ القيس', page: 'معلقة امرئ القيس', work: '«المعلقات»' },
          { title: 'يوم البسوس', page: 'العقد الفريد/الجزء الخامس', heading: 'يوم البسوس', work: '«العقد الفريد» لابن عبد ربه' },
        ],
      },
    });
    const built = await buildChapters(entry.source, fakeWs(VOLUME_PAGES));
    expect(built.chapters.map((c) => c.title)).toEqual(['يوم داحس والغبراء', 'معلقة امرئ القيس', 'يوم البسوس']);
    expect(built.chapters[0].text).toBe(`${Array(40).fill('داحس').join(' ')}\n\nالمصدر: «العقد الفريد» لابن عبد ربه، من ويكي مصدر.`);
    expect(built.chapters[1].text).toBe('قفا نبك … بسقط اللوى\n\nالمصدر: «المعلقات»، من ويكي مصدر.');

    await importBook(t.db, entry, built, NOW);
    expect((await bookRow('volume')).attributionText).toBe(
      'مجلد من إعداد «كان يا ما كان»، جُمعت نصوصه كما هي من ويكي مصدر: «العقد الفريد» لابن عبد ربه، «المعلقات».',
    );
    expect((await bookRow('volume')).sourceUrl).toBe(pageUrl('العقد الفريد/الجزء الخامس'));
  });

  test('a volume piece does not repeat its own title at the top', async () => {
    const ws = fakeWs({ 'معلقة زهير بن أبي سلمى': '<p>معلقة زهير بن أبي سلمى</p><div class="abyat-sdr">أمن أم أوفى</div><div class="abyat-ajz">دمنة لم تكلم</div>' });
    const built = await buildChapters(
      { kind: 'volume', pieces: [{ title: 'معلقة زهير بن أبي سلمى', page: 'معلقة زهير بن أبي سلمى', work: '«معلقة زهير بن أبي سلمى»' }] },
      ws,
    );
    expect(built.chapters[0].text).toBe('أمن أم أوفى … دمنة لم تكلم\n\nالمصدر: «معلقة زهير بن أبي سلمى»، من ويكي مصدر.');
  });

  test('a volume piece whose heading is not on its page fails, naming the piece', async () => {
    const source = {
      kind: 'volume' as const,
      pieces: [{ title: 'يوم ذي قار', page: 'العقد الفريد/الجزء الخامس', heading: 'يوم ذي قار', work: '«العقد الفريد»' }],
    };
    await expect(buildChapters(source, fakeWs(VOLUME_PAGES))).rejects.toThrow('لم نجد «يوم ذي قار» في «العقد الفريد/الجزء الخامس»');
  });
});

test('the approval table lists each section with its books, source, licence, pages and approval', () => {
  const md = catalogTable([
    { section: 'الأدب والحكمة', title: 'البخلاء', author: 'الجاحظ', url: pageUrl('البخلاء'), pages: 3, approved: false },
    { section: 'الأدب والحكمة', title: 'كليلة ودمنة', author: 'ابن المقفع', url: pageUrl('كليلة ودمنة'), pages: 120, approved: true },
  ]);
  expect(md).toContain('## الأدب والحكمة');
  expect(md).toContain(`| البخلاء | الجاحظ | [ويكي مصدر](${pageUrl('البخلاء')}) | 3 | ينتظر الاعتماد |`);
  expect(md).toContain('| كليلة ودمنة | ابن المقفع |');
  expect(md).toContain('| 120 | معتمد |');
  expect(md).toContain(LICENSE);
});
