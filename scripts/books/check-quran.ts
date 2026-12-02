import { asc, eq, inArray } from 'drizzle-orm';
import type { Db } from '@/lib/db/client';
import { books, chapters, chapterTexts } from '@/lib/db/schema';
import { CATALOG } from './catalog';
import { checkQuotes, findQuranQuotes, loadQuran, TANZIL_FILE, type Quran } from './quran';

/** One book's Qur'an check, from the text already imported (pages joined per chapter). */
async function checkBook(db: Db, quran: Quran, bookId: number) {
  const rows = await db
    .select({ title: chapters.title, pages: chapterTexts.pages })
    .from(chapters)
    .innerJoin(chapterTexts, eq(chapterTexts.chapterId, chapters.id))
    .where(eq(chapters.bookId, bookId))
    .orderBy(asc(chapters.position));
  const found = rows.flatMap((r) => findQuranQuotes(r.pages.join('\n\n')).map((q) => ({ ...q, chapter: r.title })));
  const { checked, problems } = checkQuotes(found, quran);
  return { found: found.length, checked, problems: problems.map((p) => ({ ...p, chapter: found.find((f) => f.quote === p.quote)?.chapter ?? '' })) };
}

// CLI: npx tsx --env-file=.env.local scripts/books/check-quran.ts [slug …]
// Writes docs/books/quran-check.md. Needs the Tanzil file at .cache/reference/quran-simple-clean.txt.
if (process.argv[1]?.replace(/\\/g, '/').endsWith('scripts/books/check-quran.ts')) {
  void (async () => {
    const { writeFileSync } = await import('node:fs');
    const { db } = await import('@/lib/db/client');
    const quran = loadQuran();
    if (!quran) throw new Error(`ملف القرآن المدقق مو موجود: ${TANZIL_FILE}`);

    const wanted = process.argv.slice(2);
    const entries = CATALOG.filter((b) => !wanted.length || wanted.includes(b.slug));
    const rows = await db.select({ id: books.id, slug: books.slug }).from(books).where(inArray(books.slug, entries.map((e) => e.slug)));
    const out = [
      '# مراجعة الآيات القرآنية في الكتب',
      '',
      'كل آية منقولة بين {…} أو ﴿…﴾ قورنت حرفًا بحرف (بدون التشكيل) بنص القرآن المدقق من [مشروع تنزيل](https://tanzil.net). الآيات الأقصر من ثلاث كلمات ما تنفحص.',
      '',
      '| الكتاب | آيات منقولة | فُحصت | مطابقة | تحتاج مراجعة |',
      '|---|---|---|---|---|',
    ];
    const details: string[] = [];
    for (const entry of entries) {
      const row = rows.find((r) => r.slug === entry.slug);
      if (!row) continue;
      const r = await checkBook(db, quran, row.id);
      out.push(`| ${entry.title} | ${r.found} | ${r.checked} | ${r.checked - r.problems.length} | ${r.problems.length} |`);
      console.log(`${r.problems.length ? '⚠' : '✓'} ${entry.title}: ${r.found} منقولة، ${r.checked} فُحصت، ${r.problems.length} تحتاج مراجعة`);
      if (r.problems.length) {
        details.push('', `## ${entry.title}`);
        for (const p of r.problems) {
          details.push('', `- «${p.chapter}»: {${p.quote}}${p.ref ? ` [${p.ref}]` : ''}`, `  - النص المدقق: ${p.expected ?? '(بدون مرجع، ما لقيناها في القرآن بهذا اللفظ)'}`);
        }
      }
    }
    writeFileSync('docs/books/quran-check.md', `${[...out, ...details].join('\n')}\n`);
    console.log('التقرير: docs/books/quran-check.md');
    process.exit(0);
  })().catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  });
}
