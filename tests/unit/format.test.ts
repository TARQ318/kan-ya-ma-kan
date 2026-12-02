import { describe, expect, test } from 'vitest';
import { deathLabel, jsonLd } from '@/lib/library/format';

describe('deathLabel', () => {
  test('both calendars', () => expect(deathLabel(808, 1406)).toBe('ت 808هـ / 1406م'));
  test('hijri only', () => expect(deathLabel(213, null)).toBe('ت 213هـ'));
  test('gregorian only', () => expect(deathLabel(null, 828)).toBe('ت 828م'));
  test('unknown', () => expect(deathLabel(null, null)).toBeNull());
});

describe('jsonLd', () => {
  test('escapes «<» so a title can never close the script tag', () => {
    const out = jsonLd({ name: '</script><script>alert(1)</script>' });
    expect(out).not.toContain('<');
    expect(JSON.parse(out)).toEqual({ name: '</script><script>alert(1)</script>' });
  });
});
