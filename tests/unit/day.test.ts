import { describe, expect, test } from 'vitest';
import { riyadhDay } from '@/lib/reading/day';

describe('riyadhDay (Review Focus 3)', () => {
  test('a new Riyadh day starts at 21:00 UTC', () => {
    expect(riyadhDay(new Date('2026-12-01T20:59:59Z'))).toBe('2026-12-01');
    expect(riyadhDay(new Date('2026-12-01T21:00:00Z'))).toBe('2026-12-02');
  });

  test('crosses months and years', () => {
    expect(riyadhDay(new Date('2026-12-31T21:30:00Z'))).toBe('2027-01-01');
  });
});
