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
  const { checked, problems, variants } = checkQuotes(found, quran);
  const withChapter = (list: typeof problems) => list.map((p) => ({ ...p, chapter: found.find((f) => f.quote === p.quote)?.chapter ?? '' }));
  return { found: found.length, checked, problems: withChapter(problems), variants: withChapter(variants) };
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
      '«اختلاف إملائي»: نفس الحروف برسم مختلف («تترا/تترى»، «كلما/كل ما»، «نعمة/نعمت»)، وهذا مقبول. «تحتاج مراجعة»: خطأ نقل أو مرجع غلط، ويتصحح في الكتالوج (`fixes`)، ومراجع «فتوح الشام» تنبني من جديد من المصحف المدقق (`repairQuranRefs`).',
      '',
      '| الكتاب | آيات منقولة | فُحصت | مطابقة | اختلاف إملائي | تحتاج مراجعة |',
      '|---|---|---|---|---|---|',
    ];
    const details: string[] = [];
    for (const entry of entries) {
      const row = rows.find((r) => r.slug === entry.slug);
      if (!row) continue;
      const r = await checkBook(db, quran, row.id);
      if (!r.found) continue;
      const exact = r.checked - r.problems.length - r.variants.length;
      out.push(`| ${entry.title} | ${r.found} | ${r.checked} | ${exact} | ${r.variants.length} | ${r.problems.length} |`);
      console.log(`${r.problems.length ? '⚠' : '✓'} ${entry.title}: ${r.found} منقولة، ${r.checked} فُحصت، ${r.variants.length} إملائي، ${r.problems.length} تحتاج مراجعة`);
      if (r.problems.length) {
        details.push('', `## ${entry.title}: تحتاج مراجعة`);
        for (const p of r.problems) {
          details.push('', `- «${p.chapter}»: {${p.quote}}${p.ref ? ` [${p.ref}]` : ''}`, `  - النص المدقق: ${p.expected ?? '(ما لقيناها في القرآن بهذا اللفظ)'}`);
        }
      }
      if (r.variants.length) {
        details.push('', `## ${entry.title}: اختلاف إملائي (مقبول)`, '');
        for (const p of r.variants) details.push(`- «${p.chapter}»: {${p.quote}}${p.ref ? ` [${p.ref}]` : ''}`);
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
