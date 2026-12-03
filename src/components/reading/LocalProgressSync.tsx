'use client';

import { useEffect } from 'react';
import { riyadhDay } from '@/lib/reading/day';
import { clearLocal, loadLocal } from '@/lib/reading/local-store';

const DAY_MS = 24 * 60 * 60 * 1000;
let sending = false;

/**
 * After sign-in or sign-up, sends what this browser read as a guest to the account, once per
 * account. Renders nothing.
 */
export function LocalProgressSync({ userId }: { userId: string }) {
  useEffect(() => {
    const local = loadLocal();
    if (sending || local.importedFor === userId) return;

    const now = Date.now();
    const oldest = riyadhDay(new Date(now - 729 * DAY_MS));
    const books = Object.entries(local.books).map(([slug, b]) => ({ slug, page: b.page }));
    const days = Object.entries(local.days)
      .filter(([day, pages]) => day >= oldest && pages > 0)
      .map(([day, pages]) => ({ day, pages: Math.min(pages, 1000) }));
    if (!books.length && !days.length) return;

    sending = true;
    fetch('/api/reading/import', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ books: books.slice(0, 500), days: days.slice(-800) }),
    })
      .then((res) => {
        // Moved, not copied: once the account has it, nothing stays behind for the next person on
        // this browser, and no other account can import it (security audit run-1).
        if (res.ok) clearLocal();
      })
      .catch(() => {
        // Offline: try again on the next page.
      })
      .finally(() => {
        sending = false;
      });
  }, [userId]);

  return null;
}
