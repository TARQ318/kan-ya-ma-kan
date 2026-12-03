import { eq, inArray, sql } from 'drizzle-orm';
import type { Db } from '@/lib/db/client';
import { authors, books, bookSearch, sections } from '@/lib/db/schema';
import { searchTextFor } from '@/lib/library/search-text';
import { saveChapters } from '@/lib/reading/chapters';
import type { Built } from './build';
import type { CatalogBook } from './catalog';
import { findQuranQuotes } from './quran';

export const SOURCE_NAME = 'ويكي مصدر';
export const LICENSE = 'النص في الملكية العامة، والنسخة الرقمية من ويكي مصدر برخصة المشاع الإبداعي CC BY-SA 4.0';

/** Every quotation is checked by scripts/books/check-quran.ts and corrected through the catalog's `fixes`. */
const QURAN_NOTE = 'الآيات القرآنية مراجعة على مصحف مشروع تنزيل (tanzil.net).';

function attribution(entry: CatalogBook, built: Built): string {
  const quotesQuran = built.chapters.some((c) => findQuranQuotes(c.text).length > 0);
  const withNote = (text: string) => (quotesQuran ? `${text} ${QURAN_NOTE}` : text);
  if (entry.source.kind !== 'volume') {
    return withNote(`نُقل النص من «${built.sources[0].title}» في ويكي مصدر، ونُسّق للقراءة في «كان يا ما كان».`);
  }
  const works = [...new Set(entry.source.pieces.map((p) => p.work))];
  return withNote(`مجلد من إعداد «كان يا ما كان»، جُمعت نصوصه كما هي من ويكي مصدر: ${works.join('، ')}.`);
}

/**
 * Writes one catalog book: its author, the book with source and licence, its chapters and
 * its search row, all or nothing. A new book is a draft; `approved` publishes it; a book
 * that is already published or hidden keeps its status (the import never unpublishes).
 */
export async function importBook(
  db: Db,
  entry: CatalogBook,
  built: Built,
  now: Date,
): Promise<{ slug: string; pageCount: number; status: 'draft' | 'published' | 'hidden' }> {
  return db.transaction(async (tx) => {
    const [section] = await tx.select().from(sections).where(eq(sections.slug, entry.section));
    if (!section) throw new Error(`قسم غير معروف: ${entry.section}`);

    const [author] = await tx
      .insert(authors)
      .values(entry.author)
      .onConflictDoUpdate({
        target: authors.slug,
        set: {
          name: entry.author.name,
          deathYearHijri: entry.author.deathYearHijri,
          deathYearGregorian: entry.author.deathYearGregorian,
          bio: entry.author.bio,
        },
      })
      .returning({ id: authors.id, name: authors.name });

    const [existing] = await tx.select({ status: books.status, publishedAt: books.publishedAt }).from(books).where(eq(books.slug, entry.slug));
    const status = entry.approved ? 'published' : (existing?.status ?? 'draft');
    const publishedAt = status === 'published' ? (existing?.publishedAt ?? now) : (existing?.publishedAt ?? null);
    const fields = {
      title: entry.title,
      authorId: author.id,
      sectionId: section.id,
      description: entry.description,
      sourceName: SOURCE_NAME,
      sourceUrl: built.sources[0].url,
      license: LICENSE,
      attributionText: attribution(entry, built),
      status,
      publishedAt,
    };
    const [row] = await tx
      .insert(books)
      .values({ slug: entry.slug, ...fields })
      .onConflictDoUpdate({ target: books.slug, set: fields })
      .returning({ id: books.id });

    const { pageCount } = await saveChapters(tx, row.id, built.chapters);
    const normalizedText = searchTextFor({ title: entry.title, author: author.name, description: entry.description, section: section.name });
    await tx
      .insert(bookSearch)
      .values({ bookId: row.id, normalizedText })
      .onConflictDoUpdate({ target: bookSearch.bookId, set: { normalizedText } });

    return { slug: entry.slug, pageCount, status };
  });
}

export type TableRow = { section: string; title: string; author: string; url: string; pages: number; approved: boolean };

/** docs/books/catalog.md: what the owner reads to approve the books (spec §5). */
export function catalogTable(rows: TableRow[]): string {
  const out = [
    '# كتب «كان يا ما كان»: جدول الاعتماد',
    '',
    `كل الكتب من ويكي مصدر. الرخصة: ${LICENSE}.`,
    'الكتاب ما ينشر إلا بعد ما يعتمده صاحب المشروع. «الصفحات» صفحات ثابتة من حوالي 250 كلمة.',
  ];
  for (const name of [...new Set(rows.map((r) => r.section))]) {
    out.push('', `## ${name}`, '', '| الكتاب | المؤلف | المصدر | الصفحات | الحالة |', '|---|---|---|---|---|');
    for (const r of rows.filter((x) => x.section === name)) {
      out.push(`| ${r.title} | ${r.author} | [ويكي مصدر](${r.url}) | ${r.pages} | ${r.approved ? 'معتمد' : 'ينتظر الاعتماد'} |`);
    }
  }
  return `${out.join('\n')}\n`;
}

// CLI: npx tsx --env-file=.env.local scripts/books/import.ts [slug …]
// Runs on the developer's machine only (spec §10). No top-level await: tsx runs this as CommonJS.
if (process.argv[1]?.replace(/\\/g, '/').endsWith('scripts/books/import.ts')) {
  void (async () => {
    const { writeFileSync, mkdirSync } = await import('node:fs');
    const { db } = await import('@/lib/db/client');
    const { CATALOG } = await import('./catalog');
    const { buildChapters } = await import('./build');
    const { createWikisource, pageUrl } = await import('./wikisource');

    const wanted = process.argv.slice(2);
    const unknown = wanted.filter((slug) => !CATALOG.some((b) => b.slug === slug));
    if (unknown.length) throw new Error(`مو في الكتالوج: ${unknown.join('، ')}`);
    const ws = createWikisource({ cacheDir: '.cache/wikisource' });
    let failed = 0;

    for (const entry of CATALOG.filter((b) => !wanted.length || wanted.includes(b.slug))) {
      try {
        const built = await buildChapters(entry.source, ws);
        const result = await importBook(db, entry, built, new Date());
        console.log(`✓ ${entry.title}: ${result.pageCount} صفحة، ${built.chapters.length} فصل، ${result.status}`);
        for (const w of built.warnings) console.log(`    تنبيه: ${w}`);
      } catch (error) {
        failed++;
        console.error(`✗ ${entry.title}: ${error instanceof Error ? error.message : String(error)}`);
      }
    }

    const counts = await db
      .select({ slug: books.slug, pages: books.pageCount, section: sections.name, author: authors.name, order: sections.sortOrder })
      .from(books)
      .innerJoin(sections, eq(books.sectionId, sections.id))
      .innerJoin(authors, eq(books.authorId, authors.id))
      .where(inArray(books.slug, CATALOG.map((b) => b.slug)))
      .orderBy(sql`${sections.sortOrder}`);
    const rows = counts.map((c) => {
      const entry = CATALOG.find((b) => b.slug === c.slug)!;
      const first = entry.source.kind === 'volume' ? entry.source.pieces[0].page : entry.source.title;
      return { section: c.section, title: entry.title, author: c.author, url: pageUrl(first), pages: c.pages, approved: entry.approved };
    });
    mkdirSync('docs/books', { recursive: true });
    writeFileSync('docs/books/catalog.md', catalogTable(rows));
    console.log(`جدول الاعتماد: docs/books/catalog.md (${rows.length} كتاب)`);

    // The site caches the library for hours: tell it the books changed (BETTER_AUTH_URL is the site's address).
    const site = process.env.BETTER_AUTH_URL;
    const secret = process.env.REVALIDATE_SECRET;
    if (!site || !secret) {
      console.log('تنبيه: ما حدّثنا ذاكرة الموقع (REVALIDATE_SECRET أو BETTER_AUTH_URL ناقص). الكتب تظهر بعد ساعات.');
    } else {
      const res = await fetch(new URL('/api/revalidate', site), { method: 'POST', headers: { authorization: `Bearer ${secret}` } }).catch(() => null);
      console.log(res?.ok ? `حدّثنا ذاكرة الموقع: ${site}` : `تنبيه: ما قدرنا نحدّث ذاكرة الموقع (${res ? res.status : 'الموقع مو شغّال'})`);
    }
    process.exit(failed ? 1 : 0);
  })().catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  });
}
