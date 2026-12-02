/** Pure helpers for <Pagination />. */

export type PageItem = number | 'gap';

/**
 * Up to 7 pages: all of them. More: first, last, the current page and its neighbours,
 * with skipped runs as 'gap' (a «…» never stands in for a single page).
 */
export function pageList(page: number, pages: number): PageItem[] {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1);
  const wanted = new Set([1, pages, page - 1, page, page + 1].filter((p) => p >= 1 && p <= pages));
  const sorted = [...wanted].sort((a, b) => a - b);
  const items: PageItem[] = [];
  sorted.forEach((p, i) => {
    const prev = sorted[i - 1];
    if (i > 0 && p - prev === 2) items.push(prev + 1);
    else if (i > 0 && p - prev > 2) items.push('gap');
    items.push(p);
  });
  return items;
}

/** Page 1 is the bare path, so each page has exactly one URL. */
export function pageHref(path: string, page: number): string {
  return page <= 1 ? path : `${path}?page=${page}`;
}
