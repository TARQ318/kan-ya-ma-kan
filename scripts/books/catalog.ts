/**
 * The real library: every book and volume the import brings in from Arabic Wikisource.
 * A book is published only when the owner has approved it here (`approved: true`).
 *
 * Sources (spec §5): ar.wikisource.org only. Hindawi is excluded (its terms forbid
 * redistributing any content) and so are Shamela copies.
 */

export type SectionSlug =
  | 'seerah'
  | 'religious-culture'
  | 'islamic-history'
  | 'arab-history'
  | 'epics'
  | 'literature'
  | 'travels'
  | 'science-thought';

export type Source = (
  /** One page; chapters start at headings of `split` or above (no `split`: the page is one chapter). */
  | { kind: 'page'; title: string; split?: 2 | 3 }
  /** An index page: each page of the book it links to is a chapter (or several, with `split`). */
  | { kind: 'index'; title: string; split?: 2 | 3 }
  /** A book laid out unevenly: these pages in this order, each a chapter (or several, with `split`). */
  | { kind: 'parts'; title: string; parts: { page: string; title?: string; split?: 2 | 3 }[] }
  /** Our own volume (مجلد): complete pieces, kept as written, each a chapter that ends with its source. */
  | { kind: 'volume'; pieces: { title: string; page: string; heading?: string; work: string }[] }
) & {
  /** Chapter titles to correct (a typo in the source, or a page named «الصفحة الأولى»). */
  rename?: Record<string, string>;
};

export type CatalogBook = {
  slug: string;
  title: string;
  section: SectionSlug;
  description: string;
  approved: boolean;
  author: { slug: string; name: string; deathYearHijri: number | null; deathYearGregorian: number | null; bio: string };
  source: Source;
};

export const CATALOG: CatalogBook[] = [];
