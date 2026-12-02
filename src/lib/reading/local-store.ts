import { z } from 'zod';
import { riyadhDay } from './day';

/**
 * A guest's reading lives in this browser: the last page of each book, pages read per Riyadh
 * day, and a running total. Anything unreadable (old version, hand-edited, blocked storage)
 * behaves as empty, so the reader always works.
 */
export const LOCAL_PROGRESS_KEY = 'kymk:progress';

const count = z.number().int().nonnegative();
const localSchema = z.object({
  v: z.literal(1),
  books: z.record(
    z.string(),
    z.object({ page: z.number().int().positive(), pageCount: z.number().int().positive(), at: z.string() }),
  ),
  days: z.record(z.string().regex(/^\d{4}-\d{2}-\d{2}$/), count),
  readTotal: count,
  importedFor: z.string().optional(),
});

export type LocalProgress = z.infer<typeof localSchema>;

const empty = (): LocalProgress => ({ v: 1, books: {}, days: {}, readTotal: 0 });

export function loadLocal(): LocalProgress {
  try {
    const parsed = localSchema.safeParse(JSON.parse(localStorage.getItem(LOCAL_PROGRESS_KEY) ?? 'null'));
    return parsed.success ? parsed.data : empty();
  } catch {
    return empty();
  }
}

function update(change: (data: LocalProgress) => void) {
  const data = loadLocal();
  change(data);
  try {
    localStorage.setItem(LOCAL_PROGRESS_KEY, JSON.stringify(data));
  } catch {
    // Private mode or full storage: progress lasts for this page only.
  }
}

export function setLocalPosition(slug: string, page: number, pageCount: number, now: Date) {
  update((data) => {
    data.books[slug] = { page, pageCount, at: now.toISOString() };
  });
}

export function addLocalRead(now: Date) {
  update((data) => {
    const day = riyadhDay(now);
    data.days[day] = (data.days[day] ?? 0) + 1;
    data.readTotal += 1;
  });
}

/** After the account is deleted, nothing it read stays behind in this browser. */
export function clearLocal() {
  try {
    localStorage.removeItem(LOCAL_PROGRESS_KEY);
  } catch {
    // Blocked storage held nothing to clear.
  }
}

export function markImported(userId: string) {
  update((data) => {
    data.importedFor = userId;
  });
}
