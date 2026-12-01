type Cancel = () => void;

export type PageTimer = { show(page: number): void; hide(): void; dispose(): void };

/**
 * Decides when a page has been read: it must stay visible for `thresholdMs` (15 s), and time
 * with the tab hidden doesn't count. Showing another page starts that page from zero, so fast
 * flipping counts nothing. Each page counts once per timer. The clock and scheduler are
 * injectable for tests.
 */
export function createPageTimer({
  thresholdMs = 15_000,
  now = Date.now,
  schedule = (fn: () => void, ms: number): Cancel => {
    const id = setTimeout(fn, ms);
    return () => clearTimeout(id);
  },
  onCounted,
}: {
  thresholdMs?: number;
  now?: () => number;
  schedule?: (fn: () => void, ms: number) => Cancel;
  onCounted: (page: number) => void;
}): PageTimer {
  const counted = new Set<number>();
  let page: number | null = null;
  let seen = 0; // visible ms before the current stretch
  let visibleSince: number | null = null;
  let cancel: Cancel | null = null;
  let disposed = false;

  const elapsed = () => seen + (visibleSince === null ? 0 : now() - visibleSince);

  const check = () => {
    if (page === null || counted.has(page) || elapsed() < thresholdMs) return;
    counted.add(page);
    onCounted(page);
  };

  const stopClock = () => {
    cancel?.();
    cancel = null;
    if (visibleSince !== null) seen += now() - visibleSince;
    visibleSince = null;
  };

  return {
    show(next) {
      if (disposed) return;
      if (next !== page) {
        stopClock();
        check();
        page = next;
        seen = 0;
      } else if (visibleSince !== null) {
        return; // already showing
      }
      visibleSince = now();
      if (!counted.has(next)) cancel = schedule(check, Math.max(0, thresholdMs - seen));
    },
    hide() {
      if (disposed) return;
      stopClock();
      check();
    },
    dispose() {
      if (disposed) return;
      stopClock();
      check();
      disposed = true;
    },
  };
}
