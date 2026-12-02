import { describe, expect, test } from 'vitest';
import { riyadhDay } from '@/lib/reading/day';
import { computeStreak } from '@/lib/reading/streak';

const TODAY = '2026-12-10';

describe('computeStreak (Review Focus 3)', () => {
  test('no reading, no streak', () => {
    expect(computeStreak([], TODAY)).toEqual({ current: 0, longest: 0 });
  });

  test('reading today starts a streak of 1', () => {
    expect(computeStreak([TODAY], TODAY)).toEqual({ current: 1, longest: 1 });
  });

  test('a run that ended yesterday is still alive today', () => {
    expect(computeStreak(['2026-12-08', '2026-12-09'], TODAY)).toEqual({ current: 2, longest: 2 });
  });

  test('a one-day gap breaks it, and the longest run is kept', () => {
    expect(computeStreak(['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-08'], TODAY)).toEqual({ current: 0, longest: 3 });
  });

  test('order and duplicates do not matter, and runs cross months', () => {
    const days = ['2026-12-10', '2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06', '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10'];
    expect(computeStreak(days, TODAY)).toEqual({ current: 11, longest: 11 });
  });

  test('23:59 and 00:01 in Riyadh are two days of one streak', () => {
    const late = riyadhDay(new Date('2026-12-09T20:59:00Z'));
    const early = riyadhDay(new Date('2026-12-09T21:01:00Z'));
    expect([late, early]).toEqual(['2026-12-09', '2026-12-10']);
    expect(computeStreak([late, early], TODAY).current).toBe(2);
  });
});
