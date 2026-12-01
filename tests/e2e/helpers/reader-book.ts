import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import type { Client } from 'pg';
import * as schema from '@/lib/db/schema';
import { saveChapters } from '@/lib/reading/chapters';

/**
 * A published, readable book for the reader tests: three chapters of four pages (12 pages,
 * more than the 10 that trigger the sign-up invitation). Every page is one 250-word
 * paragraph that starts «الصفحة <n>», so a page's content is easy to recognise.
 */
export const READER_BOOK = {
  slug: 'e2e-reader-book',
  title: 'كتاب القارئ التجريبي',
  pageCount: 12,
  chapters: ['الفصل الأول', 'الفصل الثاني', 'الفصل الثالث'],
  sourceName: 'نص اختبار',
  sourceUrl: 'https://example.com/e2e-reader-book',
  license: 'CC0',
};

const FILLER = 'وكان الناس يجتمعون في المساء حول الراوي فيحكي لهم من أخبار الأولين ما يطول به السمر';

function page(n: number): string {
  const words = `الصفحة ${n}، ${FILLER}`.split(' ');
  const out: string[] = [];
  while (out.length < 250) out.push(...words);
  return out.slice(0, 250).join(' ');
}

export async function insertReaderBook(client: Client) {
  const db = drizzle(client, { schema });
  const [section] = await db.select().from(schema.sections).where(eq(schema.sections.slug, 'epics'));
  const [author] = await db.select().from(schema.authors).where(eq(schema.authors.slug, 'folk-tradition'));
  if (!section || !author) throw new Error('e2e needs the sample library: run scripts/seed.ts first');

  const [book] = await db
    .insert(schema.books)
    .values({
      slug: READER_BOOK.slug,
      title: READER_BOOK.title,
      authorId: author.id,
      sectionId: section.id,
      description: 'كتاب يستخدم لاختبار القارئ فقط.',
      status: 'published',
      publishedAt: new Date(),
      sourceName: READER_BOOK.sourceName,
      sourceUrl: READER_BOOK.sourceUrl,
      license: READER_BOOK.license,
    })
    .onConflictDoUpdate({ target: schema.books.slug, set: { status: 'published' } })
    .returning({ id: schema.books.id });

  await saveChapters(
    db,
    book.id,
    READER_BOOK.chapters.map((title, c) => ({
      title,
      text: [1, 2, 3, 4].map((i) => page(c * 4 + i)).join('\n\n'),
    })),
  );
}

export async function deleteReaderBook(client: Client) {
  await client.query(`delete from books where slug = $1`, [READER_BOOK.slug]);
}
