import { describe, expect, it } from 'vitest';
import { builtAtLabel } from '@/lib/admin/built-at';

describe('builtAtLabel', () => {
  it('gives the day and the Riyadh time the live version was built', () => {
    // 14:10 UTC is 5:10 in the evening in Riyadh.
    expect(builtAtLabel('2026-12-05T14:10:00.000Z')).toBe('5 ديسمبر 2026، الساعة 5:10 م');
    expect(builtAtLabel('2026-12-05T22:30:00.000Z')).toBe('6 ديسمبر 2026، الساعة 1:30 ص');
  });

  it('says nothing when the build time is missing or broken', () => {
    expect(builtAtLabel(undefined)).toBeNull();
    expect(builtAtLabel('not a date')).toBeNull();
  });
});
