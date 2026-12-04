/**
 * Sends a signed-in reader's place and read pages to the server in batches, never per page
 * turn: every 30 s, when the chapter (or book) changes, and when the page is hidden or left.
 * Lives at module level so a batch survives the reader re-rendering between pages.
 */
const URL_PATH = '/api/reading/progress';
const EVERY_MS = 30_000;

type Pending = { slug: string; page: number; chapter: number; counted: number };

let pending: Pending | null = null;
let dirty = false;
let sentPlace: { slug: string; chapter: number } | null = null;
let interval: ReturnType<typeof setInterval> | null = null;

function flush(leaving = false) {
  if (!pending || !dirty) return;
  const batch = { ...pending };
  const body = JSON.stringify({ slug: batch.slug, page: batch.page, counted: batch.counted });
  pending.counted = 0;
  dirty = false;
  sentPlace = { slug: batch.slug, chapter: batch.chapter };

  if (leaving && navigator.sendBeacon?.(URL_PATH, new Blob([body], { type: 'application/json' }))) return;
  fetch(URL_PATH, { method: 'POST', body, headers: { 'content-type': 'application/json' }, keepalive: true })
    .then((res) => {
      if (!res.ok && res.status >= 500) throw new Error(String(res.status));
    })
    .catch(() => {
      // Offline or a server hiccup: keep the pages for the next batch.
      if (pending?.slug === batch.slug) {
        pending.counted += batch.counted;
        dirty = true;
      }
    });
}

/** The reader opened `page`: remember it, and send at once on a new chapter or book. */
export function trackPage(slug: string, page: number, chapter: number) {
  if (pending && pending.slug !== slug) flush();
  pending = { slug, page, chapter, counted: pending?.slug === slug ? pending.counted : 0 };
  dirty = true;
  if (!sentPlace || sentPlace.slug !== slug || sentPlace.chapter !== chapter) flush();
  interval ??= setInterval(() => flush(), EVERY_MS);
}

export function countPage() {
  if (!pending) return;
  pending.counted += 1;
  dirty = true;
}

export const flushOnLeave = () => flush(true);

let openReaders = 0;

/**
 * A reader page opened. Returns what to call when it closes: if no reader opened in its place
 * (the visitor went to «مكتبتي» or a book page, not the next page), what's waiting goes now,
 * so «مكتبتي» shows today's pages and nothing waits for a 30-second batch that may never come.
 */
export function openReader() {
  openReaders += 1;
  return () => {
    openReaders -= 1;
    // The next reader page (if any) mounts in the same commit, before this runs.
    queueMicrotask(() => {
      if (openReaders === 0) flush();
    });
  };
}
