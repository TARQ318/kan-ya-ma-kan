import { describe, expect, test } from 'vitest';
import { bookCount, dayCount, pageCount, readerCount } from '@/lib/arabic/plural';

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

describe('dayCount and pageCount', () => {
  test.each([
    [1, 'يوم واحد'],
    [2, 'يومان'],
    [3, '3 أيام'],
    [10, '10 أيام'],
    [11, '11 يومًا'],
    [100, '100 يوم'],
  ])('%i → %s', (n, expected) => {
    expect(dayCount(n)).toBe(expected);
  });

  test.each([
    [1, 'صفحة واحدة'],
    [2, 'صفحتان'],
    [5, '5 صفحات'],
    [20, '20 صفحةً'],
    [100, '100 صفحة'],
  ])('%i → %s', (n, expected) => {
    expect(pageCount(n)).toBe(expected);
  });
});

describe('readerCount', () => {
  test.each([
    [1, 'قارئ واحد'],
    [2, 'قارئان'],
    [7, '7 قرّاء'],
    [15, '15 قارئًا'],
    [200, '200 قارئ'],
  ])('%i → %s', (n, expected) => {
    expect(readerCount(n)).toBe(expected);
  });
});
