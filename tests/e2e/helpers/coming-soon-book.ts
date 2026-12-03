import type { Client } from 'pg';

/**
 * A published book whose text hasn't arrived yet, for the «قريبًا» tests. The sample books
 * can't play this part: once phase 5 imports their real text, they are readable.
 * Global setup inserts it; global teardown removes it.
 */
export const COMING_SOON_BOOK = { slug: 'e2e-coming-soon', title: 'كتاب قادم للاختبار' };

export async function createComingSoonBook(client: Client) {
  const { rows } = await client.query<{ section_id: number; author_id: number }>(
    `select (select id from sections where slug = 'literature') as section_id,
            (select id from authors where slug = 'al-jahiz') as author_id`,
  );
  const { section_id, author_id } = rows[0] ?? {};
  if (!section_id || !author_id) throw new Error('e2e needs the sample library: run scripts/seed.ts first');

  await client.query(
    `insert into books (slug, title, author_id, section_id, description, source_name, status, published_at, page_count)
     values ($1, $2, $3, $4, 'كتاب منشور ما وصل نصه بعد، لاختبار «قريبًا».', 'قريبًا', 'published', now(), 0)
     on conflict (slug) do update set status = 'published', page_count = 0, source_name = 'قريبًا'`,
    [COMING_SOON_BOOK.slug, COMING_SOON_BOOK.title, author_id, section_id],
  );
}

export async function deleteComingSoonBook(client: Client) {
  await client.query(`delete from books where slug = $1`, [COMING_SOON_BOOK.slug]);
}
