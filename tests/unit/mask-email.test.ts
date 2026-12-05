import { describe, expect, it } from 'vitest';
import { maskEmail } from '@/lib/admin/mask-email';

describe('maskEmail', () => {
  it('keeps the first two letters and the domain, so a screenshot does not give the address away', () => {
    expect(maskEmail('reader@gmail.com')).toBe('re…@gmail.com');
  });

  it('keeps one letter when the name before @ is that short', () => {
    expect(maskEmail('ab@x.com')).toBe('a…@x.com');
    expect(maskEmail('a@x.com')).toBe('a…@x.com');
  });

  it('copes with an address without @', () => {
    expect(maskEmail('weird')).toBe('we…');
  });
});
