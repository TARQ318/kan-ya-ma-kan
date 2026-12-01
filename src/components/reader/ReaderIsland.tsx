'use client';

import { useEffect } from 'react';
import { addLocalRead, setLocalPosition } from '@/lib/reading/local-store';
import { createPageTimer } from '@/lib/reading/timer';

/**
 * Keeps the reader's place and counts read pages, with no save button: the page is saved the
 * moment it opens, and it counts once it has been visible for 15 seconds (hidden-tab time
 * doesn't count). Renders nothing.
 */
export function ReaderIsland({ slug, page, pageCount }: { slug: string; page: number; pageCount: number }) {
  useEffect(() => {
    setLocalPosition(slug, page, pageCount, new Date());

    const timer = createPageTimer({ onCounted: () => addLocalRead(new Date()) });
    const sync = () => (document.visibilityState === 'visible' ? timer.show(page) : timer.hide());
    const leave = () => timer.hide();

    sync();
    document.addEventListener('visibilitychange', sync);
    window.addEventListener('pagehide', leave);
    return () => {
      document.removeEventListener('visibilitychange', sync);
      window.removeEventListener('pagehide', leave);
      timer.dispose();
    };
  }, [slug, page, pageCount]);

  return null;
}
