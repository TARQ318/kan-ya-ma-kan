import { describe, expect, it } from 'vitest';
import { seenLabel } from '@/lib/admin/seen-label';

describe('seenLabel', () => {
  const today = '2026-12-10';
  it('says today and yesterday in words', () => {
    expect(seenLabel('2026-12-10', today)).toBe('اليوم');
    expect(seenLabel('2026-12-09', today)).toBe('أمس');
  });
  it('counts the days for the last month, with correct Arabic agreement', () => {
    expect(seenLabel('2026-12-08', today)).toBe('قبل يومين');
    expect(seenLabel('2026-12-07', today)).toBe('قبل 3 أيام');
    expect(seenLabel('2026-11-20', today)).toBe('قبل 20 يومًا');
  });
  it('gives the date when it is older than a month, across the year end too', () => {
    expect(seenLabel('2026-10-01', today)).toBe('1 أكتوبر 2026');
    expect(seenLabel('2026-12-30', '2027-01-02')).toBe('قبل 3 أيام');
  });
  it('says so when we do not know', () => {
    expect(seenLabel(null, today)).toBe('ما ندري');
  });
});
