import { normalizeArabic } from '@/lib/arabic/normalize';

export type SearchableBook = { title: string; author: string; description: string; section: string };

/** The normalised blob stored in `book_search.normalized_text` (spec §10). */
export function searchTextFor(b: SearchableBook): string {
  return normalizeArabic([b.title, b.author, b.description, b.section].join(' '));
}
