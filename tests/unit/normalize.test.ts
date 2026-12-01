import { describe, expect, test } from 'vitest';
import { normalizeArabic } from '@/lib/arabic/normalize';

const cases: [string, string][] = [
  ['أَحْمَد', 'احمد'], // tashkeel + hamza on alef
  ['مقدمة ابن خلدون', 'مقدمه ابن خلدون'], // ta marbuta
  ['إحياء علوم الدين', 'احياء علوم الدين'], // hamza below alef
  ['آدم', 'ادم'], // madda
  ['ٱلرحمن', 'الرحمن'], // alef wasla
  ['مُسْتَشْفَى', 'مستشفي'], // alef maqsura + tashkeel
  ['كتـــاب', 'كتاب'], // tatweel
  ['رحلة ٢', 'رحله 2'], // Arabic-Indic digits
  ['۱۴۴۷', '1447'], // Extended (Persian) digits
  ['  Ibn   KHALDUN ', 'ibn khaldun'], // Latin case + whitespace
  ['سؤال', 'سوال'], // waw hamza
  ['شاطئ', 'شاطي'], // ya hamza
  ['الأَيّام', 'الايام'], // shadda
  ['قرآنٌ', 'قران'], // tanween
  ['هٰذا', 'هذا'], // superscript alef
];

describe('normalizeArabic', () => {
  test.each(cases)('%s → %s', (input, expected) => {
    expect(normalizeArabic(input)).toBe(expected);
  });

  test('is idempotent', () => {
    for (const [input] of cases) {
      const once = normalizeArabic(input);
      expect(normalizeArabic(once)).toBe(once);
    }
  });

  test('handles empty and whitespace-only input', () => {
    expect(normalizeArabic('')).toBe('');
    expect(normalizeArabic('   \n\t ')).toBe('');
  });

  test('a spelling variant and the original normalise to the same text', () => {
    expect(normalizeArabic('مقدمه ابن خلدون')).toBe(normalizeArabic('مُقَدِّمَةُ ابْنِ خَلْدُون'));
    expect(normalizeArabic('احمد')).toBe(normalizeArabic('أحمد'));
  });
});
