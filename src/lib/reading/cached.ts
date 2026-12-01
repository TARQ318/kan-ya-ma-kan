import 'server-only';
import { cacheLife, cacheTag } from 'next/cache';
import { db } from '@/lib/db/client';
import { bookTag, LIBRARY_TAG } from '@/lib/library/cached';
import { chapterPages, getReadableBook, locatePage, readableBookCards, readableBookSlugs, type ReaderPage } from './queries';

/**
 * Cached reads for the reader. Texts change only when the admin republishes a book, so
 * entries live for days and carry `book:<slug>` for on-demand revalidation (phase 4).
 */

export async function cachedReadableBook(slug: string) {
  'use cache';
  cacheLife('days');
  cacheTag(LIBRARY_TAG, bookTag(slug));
  return getReadableBook(db, slug);
}

export async function cachedReadableSlugs() {
  'use cache';
  cacheLife('days');
  cacheTag(LIBRARY_TAG);
  return readableBookSlugs(db);
}

export async function cachedReadableCards() {
  'use cache';
  cacheLife('days');
  cacheTag(LIBRARY_TAG);
  return readableBookCards(db);
}

/** One DB read per chapter: every page of the chapter is then served from this entry. */
async function cachedChapterPages(slug: string, chapterId: number) {
  'use cache';
  cacheLife('days');
  cacheTag(LIBRARY_TAG, bookTag(slug));
  return chapterPages(db, chapterId);
}

export async function cachedReaderPage(slug: string, page: number): Promise<ReaderPage | null> {
  const book = await cachedReadableBook(slug);
  const located = book && locatePage(book, page);
  if (!book || !located) return null;
  const text = (await cachedChapterPages(slug, located.chapter.id))[located.index];
  return text === undefined ? null : { book, chapter: located.chapter, text, page };
}
