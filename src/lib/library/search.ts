import { and, desc, eq, sql } from 'drizzle-orm';
import { normalizeArabic } from '@/lib/arabic/normalize';
import type { Db } from '@/lib/db/client';
import { authors, books, bookSearch, sections } from '@/lib/db/schema';
import { cardFields, isPublished, type BookCardData } from './queries';

export const SEARCH_MAX_LENGTH = 100;
export const SEARCH_MIN_LENGTH = 2;
export const SEARCH_LIMIT = 20;
const THRESHOLD = 0.2;
// A result must score at least half the best one (tuned on the sample library).
const RELATIVE_CUTOFF = 0.5;

/** The query as it is matched: normalised like book_search, then cut to 100 characters. */
export function normalizeQuery(query: string): string {
  return normalizeArabic(query).slice(0, SEARCH_MAX_LENGTH).trim();
}

/**
 * Arabic-aware search over published books (spec §10). The query is normalised the same
 * way as `book_search.normalized_text`, so «مقدمه» meets «مقدمة»; pg_trgm then tolerates
 * typos and partial words. Under 2 characters it returns [] without touching the database.
 * The query only ever reaches SQL as a bound parameter.
 */
export async function searchBooks(db: Db, query: string, limit = SEARCH_LIMIT): Promise<BookCardData[]> {
  const q = normalizeQuery(query);
  if ([...q].length < SEARCH_MIN_LENGTH) return [];

  const score = sql<number>`greatest(similarity(${bookSearch.normalizedText}, ${q}), word_similarity(${q}, ${bookSearch.normalizedText}))`;
  const rows = await db
    .select({ card: cardFields, score })
    .from(books)
    .innerJoin(authors, eq(books.authorId, authors.id))
    .innerJoin(sections, eq(books.sectionId, sections.id))
    .innerJoin(bookSearch, eq(bookSearch.bookId, books.id))
    .where(and(isPublished, sql`${score} >= ${THRESHOLD}`))
    .orderBy(desc(score), desc(books.publishedAt))
    .limit(limit);

  // Keep only results near the best one: «الجاحظ» scores 1.0 on his book and ~0.3 on
  // books that merely share «ال…», which readers see as noise.
  const best = rows[0]?.score ?? 0;
  return rows.filter((r) => r.score >= best * RELATIVE_CUTOFF).map((r) => r.card);
}
