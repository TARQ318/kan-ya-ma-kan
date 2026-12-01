import { describe, expect, test } from 'vitest';
import { pageHref, pageList } from '@/components/site/page-list';

describe('pageList', () => {
  test('lists every page when there are few', () => {
    expect(pageList(1, 1)).toEqual([1]);
    expect(pageList(2, 5)).toEqual([1, 2, 3, 4, 5]);
  });

  test('keeps the ends and the neighbours, with gaps marked', () => {
    expect(pageList(1, 20)).toEqual([1, 2, 'gap', 20]);
    expect(pageList(10, 20)).toEqual([1, 'gap', 9, 10, 11, 'gap', 20]);
    expect(pageList(20, 20)).toEqual([1, 'gap', 19, 20]);
    expect(pageList(3, 20)).toEqual([1, 2, 3, 4, 'gap', 20]);
  });
});

describe('pageHref', () => {
  test('page 1 is the bare path, so it has one URL', () => {
    expect(pageHref('/sections/epics', 1)).toBe('/sections/epics');
    expect(pageHref('/sections/epics', 3)).toBe('/sections/epics?page=3');
  });
});
