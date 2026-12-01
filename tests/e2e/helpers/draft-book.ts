import type { Client } from 'pg';

/**
 * A draft book that exists in the database for the whole e2e run, so tests can check
 * drafts never leak (Review Focus 3): its page is not found and search never finds it.
 * Global setup inserts it; global teardown removes it.
 */
export const DRAFT_BOOK = {
  slug: 'e2e-draft-book',
  title: 'مسودة اختبار سرية',
  // Normalised, as book_search stores it (src/lib/library/search-text.ts).
  searchText: 'مسوده اختبار سريه',
};

export async function insertDraftBook(client: Client) {
  const { rows } = await client.query<{ section_id: number; author_id: number }>(
    `select (select id from sections where slug = 'seerah') as section_id,
            (select id from authors where slug = 'ibn-hisham') as author_id`,
  );
  const { section_id, author_id } = rows[0] ?? {};
  if (!section_id || !author_id) throw new Error('e2e needs the sample library: run scripts/seed.ts first');

  const book = await client.query<{ id: number }>(
    `insert into books (slug, title, author_id, section_id, description, status)
     values ($1, $2, $3, $4, 'كتاب مسودة لا يظهر للزوار.', 'draft')
     on conflict (slug) do update set status = 'draft'
     returning id`,
    [DRAFT_BOOK.slug, DRAFT_BOOK.title, author_id, section_id],
  );
  await client.query(
    `insert into book_search (book_id, normalized_text) values ($1, $2)
     on conflict (book_id) do update set normalized_text = excluded.normalized_text`,
    [book.rows[0].id, DRAFT_BOOK.searchText],
  );
}

export async function deleteDraftBook(client: Client) {
  await client.query(`delete from books where slug = $1`, [DRAFT_BOOK.slug]);
}
