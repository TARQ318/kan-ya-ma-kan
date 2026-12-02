import 'server-only';
import { cacheLife, cacheTag } from 'next/cache';
import { db } from '@/lib/db/client';
import {
  featuredBooks,
  getBook,
  getSection,
  getSectionBooks,
  listSections,
  publishedBookSlugs,
  relatedBooks,
  type BookDetail,
  type Section,
} from './queries';
import { searchBooks } from './search';

/**
 * Cached reads for public pages, so they stay prerendered (spec §11).
 * Every entry carries the `library` tag; book and section entries also carry
 * `book:<slug>` / `section:<slug>`, so the admin (phase 4) can call
 * `revalidateTag` / `updateTag` with exactly what changed.
 */

export const LIBRARY_TAG = 'library';
export const bookTag = (slug: string) => `book:${slug}`;
export const sectionTag = (slug: string) => `section:${slug}`;

export async function cachedSections() {
  'use cache';
  cacheLife('hours');
  cacheTag(LIBRARY_TAG);
  return listSections(db);
}

export async function cachedSection(slug: string) {
  'use cache';
  cacheLife('hours');
  cacheTag(LIBRARY_TAG, sectionTag(slug));
  return getSection(db, slug);
}

export async function cachedSectionBooks(section: Pick<Section, 'id' | 'slug'>, page: number) {
  'use cache';
  cacheLife('hours');
  cacheTag(LIBRARY_TAG, sectionTag(section.slug));
  return getSectionBooks(db, section.id, page);
}

export async function cachedBook(slug: string) {
  'use cache';
  cacheLife('hours');
  cacheTag(LIBRARY_TAG, bookTag(slug));
  return getBook(db, slug);
}

export async function cachedRelatedBooks(book: Pick<BookDetail, 'id' | 'sectionId' | 'slug' | 'sectionSlug'>) {
  'use cache';
  cacheLife('hours');
  cacheTag(LIBRARY_TAG, bookTag(book.slug), sectionTag(book.sectionSlug));
  return relatedBooks(db, book);
}

/** Keyed by the normalised query, so «مقدمة» and «مقدمه» share one entry. */
export async function cachedSearch(normalizedQuery: string) {
  'use cache';
  cacheLife('hours');
  cacheTag(LIBRARY_TAG);
  return searchBooks(db, normalizedQuery);
}

export async function cachedBookSlugs() {
  'use cache';
  cacheLife('hours');
  cacheTag(LIBRARY_TAG);
  return publishedBookSlugs(db);
}

export async function cachedFeaturedBooks() {
  'use cache';
  cacheLife('hours');
  cacheTag(LIBRARY_TAG);
  return featuredBooks(db);
}
