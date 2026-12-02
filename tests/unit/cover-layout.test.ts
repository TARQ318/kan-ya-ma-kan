import { describe, expect, test } from 'vitest';
import { ORNAMENTS, ornamentFor, wrapTitle } from '@/components/books/cover-layout';

describe('ornamentFor', () => {
  test('is stable for a slug and always one of the four ornaments', () => {
    expect(ornamentFor('kalila-wa-dimna')).toBe(ornamentFor('kalila-wa-dimna'));
    for (const slug of ['a', 'seerat-ibn-hisham', 'hayy-ibn-yaqzan', 'x'.repeat(200)]) {
      expect(ORNAMENTS).toContain(ornamentFor(slug));
    }
  });

  test('spreads the sixteen sample slugs over more than one ornament', () => {
    const slugs = ['seerat-ibn-hisham', 'riyad-al-salihin', 'al-bukhala', 'hayy-ibn-yaqzan', 'kalila-wa-dimna', 'sirat-antara'];
    expect(new Set(slugs.map(ornamentFor)).size).toBeGreaterThan(1);
  });
});

describe('wrapTitle', () => {
  test('keeps a short title on one line', () => {
    expect(wrapTitle('البخلاء')).toEqual(['البخلاء']);
  });

  test('breaks on word boundaries', () => {
    expect(wrapTitle('جمهرة أنساب العرب')).toEqual(['جمهرة أنساب', 'العرب']);
  });

  test('caps the lines and marks the cut with «…»', () => {
    const lines = wrapTitle('تحفة النظار في غرائب الأمصار وعجائب الأسفار', 13, 3);
    expect(lines).toHaveLength(3);
    expect(lines[2].endsWith('…')).toBe(true);
  });

  test('never drops a single long word', () => {
    expect(wrapTitle('الاستقصاءاتالطويلةجدًا')).toEqual(['الاستقصاءاتالطويلةجدًا']);
  });
});
