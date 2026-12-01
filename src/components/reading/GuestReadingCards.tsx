'use client';

import { useSyncExternalStore } from 'react';
import type { BookCardData } from '@/lib/library/queries';
import { riyadhDay } from '@/lib/reading/day';
import { LOCAL_PROGRESS_KEY, loadLocal } from '@/lib/reading/local-store';
import { computeStreak } from '@/lib/reading/streak';
import { HomeReadingCards, type HomeReading } from './HomeReadingCards';

const GUEST_GOAL = 10;
const noSubscribe = () => () => {};

// The snapshot must be stable between calls: cache it by the raw stored string.
let lastRaw: string | null | undefined;
let lastValue: HomeReading | null = null;

function guestReading(cards: Record<string, BookCardData & { pageCount: number }>): HomeReading | null {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(LOCAL_PROGRESS_KEY);
  } catch {
    return null;
  }
  if (raw === lastRaw) return lastValue;
  lastRaw = raw;

  const local = loadLocal();
  const latest = Object.entries(local.books)
    .filter(([slug]) => cards[slug])
    .sort(([, a], [, b]) => b.at.localeCompare(a.at))[0];
  const today = riyadhDay(new Date());
  const book = latest
    ? (() => {
        const card = cards[latest[0]];
        const page = Math.min(latest[1].page, card.pageCount);
        return { ...card, page, percent: page / card.pageCount };
      })()
    : null;
  const days = Object.entries(local.days)
    .filter(([, pages]) => pages > 0)
    .map(([day]) => day);
  lastValue = { book, streak: computeStreak(days, today).current, today: { pages: local.days[today] ?? 0, goal: GUEST_GOAL } };
  return lastValue;
}

/** The homepage reading cards for a guest, from this browser's saved reading. */
export function GuestReadingCards({ cards }: { cards: Record<string, BookCardData & { pageCount: number }> }) {
  const reading = useSyncExternalStore(
    noSubscribe,
    () => guestReading(cards),
    () => null,
  );
  return reading ? <HomeReadingCards {...reading} /> : null;
}
