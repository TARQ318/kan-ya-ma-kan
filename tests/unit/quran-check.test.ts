import { describe, expect, test } from 'vitest';
import { checkQuotes, findQuranQuotes, parseTanzil, repairRefs, suraNumber } from '../../scripts/books/quran';

const QURAN = parseTanzil(
  [
    '2|198|ليس عليكم جناح أن تبتغوا فضلا من ربكم فإذا أفضتم من عرفات فاذكروا الله عند المشعر الحرام',
    '29|26|فآمن له لوط وقال إني مهاجر إلى ربي إنه هو العزيز الحكيم',
    '47|19|فاعلم أنه لا إله إلا الله واستغفر لذنبك وللمؤمنين والمؤمنات والله يعلم متقلبكم ومثواكم',
    '51|35|فأخرجنا من كان فيها من المؤمنين',
    '51|36|فما وجدنا فيها غير بيت من المسلمين',
    '23|44|ثم أرسلنا رسلنا تترى كل ما جاء أمة رسولها كذبوه فأتبعنا بعضهم بعضا',
    '3|103|واعتصموا بحبل الله جميعا ولا تفرقوا واذكروا نعمت الله عليكم إذ كنتم أعداء',
    '54|43|أكفاركم خير من أولئكم أم لكم براءة في الزبر',
    '# a comment line from the Tanzil notice',
  ].join('\n'),
);

describe('suraNumber', () => {
  test('knows sura names, with or without hamza and «سورة», and their other names', () => {
    expect(suraNumber('العنكبوت')).toBe(29);
    expect(suraNumber('سورة آل عمران')).toBe(3);
    expect(suraNumber('ال عمران')).toBe(3);
    expect(suraNumber('بني إسرائيل')).toBe(17);
    expect(suraNumber('ليس سورة')).toBeNull();
  });
});

describe('findQuranQuotes', () => {
  test('finds quotes in {} and ﴿﴾ with a reference after or before them', () => {
    const text =
      'قال: {إِنِّي مُهَاجِرٌ إِلَى رَبِّي} [العنكبوت: 26]. وقال تعالى (محمد 19): {واستغفر لذنبك وللمؤمنين والمؤمنات}. وقال ﴿فما وجدنا فيها غير بيت﴾ بلا مرجع.';
    expect(findQuranQuotes(text)).toEqual([
      { quote: 'إِنِّي مُهَاجِرٌ إِلَى رَبِّي', ref: { sura: 29, from: 26, to: 26 } },
      { quote: 'واستغفر لذنبك وللمؤمنين والمؤمنات', ref: { sura: 47, from: 19, to: 19 } },
      { quote: 'فما وجدنا فيها غير بيت', ref: null },
    ]);
  });

  test('a reference can span ayahs', () => {
    expect(findQuranQuotes('{فأخرجنا} [الذاريات: 35- 36]')[0].ref).toEqual({ sura: 51, from: 35, to: 36 });
  });
});

describe('checkQuotes', () => {
  test('a quote matches the verified text whatever its diacritics, even across two ayahs', () => {
    const quotes = findQuranQuotes(
      '{إِنِّي مُهَاجِرٌ إِلَى رَبِّي} [العنكبوت: 26] {فَأَخْرَجْنَا مَنْ كَانَ فِيهَا مِنَ الْمُؤْمِنِينَ فَمَا وَجَدْنَا} [الذاريات: 35-36]',
    );
    expect(checkQuotes(quotes, QURAN)).toEqual({ checked: 2, problems: [], variants: [] });
  });

  test('a quote cut with «…» or «...» matches when each part does', () => {
    expect(checkQuotes(findQuranQuotes('{ليس عليكم جناح ... فاذكروا الله}'), QURAN).problems).toEqual([]);
  });

  test('a wrong word is a problem, shown next to the ayah it should be', () => {
    const result = checkQuotes(findQuranQuotes('{إني مسافر إلى ربي} [العنكبوت: 26]'), QURAN);
    expect(result.checked).toBe(1);
    expect(result.problems).toEqual([
      { quote: 'إني مسافر إلى ربي', ref: 'العنكبوت 26', expected: 'فآمن له لوط وقال إني مهاجر إلى ربي إنه هو العزيز الحكيم' },
    ]);
  });

  test('a difference of spelling convention only (ى/ا, hamza seat, ة/ت, «كل ما») is a variant, not a problem', () => {
    const result = checkQuotes(
      findQuranQuotes('{ثم أرسلنا رسلنا تترا كلما جاء أمة رسولها كذبوه} {واذكروا نعمة الله عليكم إذ كنتم أعداء}'),
      QURAN,
    );
    expect(result.problems).toEqual([]);
    expect(result.variants).toEqual([
      { quote: 'ثم أرسلنا رسلنا تترا كلما جاء أمة رسولها كذبوه', ref: 'المؤمنون 44', expected: 'ثم أرسلنا رسلنا تترى كل ما جاء أمة رسولها كذبوه فأتبعنا بعضهم بعضا' },
      { quote: 'واذكروا نعمة الله عليكم إذ كنتم أعداء', ref: 'آل عمران 103', expected: 'واعتصموا بحبل الله جميعا ولا تفرقوا واذكروا نعمت الله عليكم إذ كنتم أعداء' },
    ]);
  });

  test('a missing letter is still a problem, and an unreferenced quote is shown next to the ayah it is closest to', () => {
    expect(checkQuotes(findQuranQuotes('{أكفاركم خير من أولئك}'), QURAN).problems).toEqual([
      { quote: 'أكفاركم خير من أولئك', ref: 'القمر 43', expected: 'أكفاركم خير من أولئكم أم لكم براءة في الزبر' },
    ]);
  });

  test('right words under a wrong reference are a problem, shown next to the ayah the reference names', () => {
    expect(checkQuotes(findQuranQuotes('{إني مهاجر إلى ربي} [الذاريات: 35]'), QURAN).problems).toEqual([
      { quote: 'إني مهاجر إلى ربي', ref: 'الذاريات 35', expected: 'فأخرجنا من كان فيها من المؤمنين' },
    ]);
    expect(checkQuotes(findQuranQuotes('{واذكروا نعمة الله عليكم} [آل عمران: 10]'), QURAN).problems).toEqual([
      { quote: 'واذكروا نعمة الله عليكم', ref: 'آل عمران 10', expected: null },
    ]);
  });

  test('a spelling variant under its right reference is still a variant', () => {
    const result = checkQuotes(findQuranQuotes('{واذكروا نعمة الله عليكم} [آل عمران: 103]'), QURAN);
    expect(result.problems).toEqual([]);
    expect(result.variants).toHaveLength(1);
  });

  test('«*» between two ayahs cuts a quote like «…»', () => {
    expect(checkQuotes(findQuranQuotes('{فأخرجنا من كان فيها من المؤمنين*فما وجدنا فيها غير بيت} [الذاريات: 35-36]'), QURAN).problems).toEqual([]);
  });

  test('one- or two-word quotes are too short to check and are skipped', () => {
    expect(checkQuotes(findQuranQuotes('{ربي} {إلى ربي}'), QURAN)).toEqual({ checked: 0, problems: [], variants: [] });
  });
});

describe('repairRefs', () => {
  test('a reference that lost its last digit is rewritten to the ayahs the quote is in', () => {
    const { text, repaired, dropped } = repairRefs('قال {إِنِّي مُهَاجِرٌ إِلَى رَبِّي} [العنكبوت: 2] ثم', QURAN);
    expect(text).toBe('قال {إِنِّي مُهَاجِرٌ إِلَى رَبِّي} [العنكبوت: 26] ثم');
    expect([repaired, dropped]).toEqual([1, []]);
  });

  test('a quote over two ayahs, cut with «*», gets the span', () => {
    expect(repairRefs('{فأخرجنا من كان فيها من المؤمنين*فما وجدنا فيها غير بيت} (الذاريات 3)', QURAN).text).toBe(
      '{فأخرجنا من كان فيها من المؤمنين*فما وجدنا فيها غير بيت} [الذاريات: 35-36]',
    );
  });

  test('a right reference and a quote without one are left as they are', () => {
    const text = '{إني مهاجر إلى ربي} [العنكبوت: 26] و{فما وجدنا فيها غير بيت}';
    expect(repairRefs(text, QURAN)).toEqual({ text, repaired: 0, dropped: [] });
  });

  test('a spelling variant is still found', () => {
    expect(repairRefs('{واذكروا نعمة الله عليكم إذ كنتم أعداء} [آل عمران: 10]', QURAN).text).toBe(
      '{واذكروا نعمة الله عليكم إذ كنتم أعداء} [آل عمران: 103]',
    );
  });

  test('a reference that cannot be confirmed is dropped rather than left wrong', () => {
    const { text, dropped } = repairRefs('قال {إني مسافر إلى ربي} [العنكبوت: 2]، ثم', QURAN);
    expect(text).toBe('قال {إني مسافر إلى ربي}، ثم');
    expect(dropped).toEqual(['إني مسافر إلى ربي [العنكبوت: 2]']);
  });
});
