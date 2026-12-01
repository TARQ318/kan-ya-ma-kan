import { describe, expect, test } from 'vitest';
import { bookCount } from '@/lib/arabic/plural';

describe('bookCount (Arabic number agreement)', () => {
  test.each([
    [0, 'لا توجد كتب بعد'],
    [1, 'كتاب واحد'],
    [2, 'كتابان'],
    [3, '3 كتب'],
    [10, '10 كتب'],
    [11, '11 كتابًا'],
    [99, '99 كتابًا'],
    [100, '100 كتاب'],
    [101, '101 كتاب'],
    [102, '102 كتاب'],
    [103, '103 كتب'],
    [111, '111 كتابًا'],
    [200, '200 كتاب'],
  ])('%i → %s', (n, expected) => {
    expect(bookCount(n)).toBe(expected);
  });
});
