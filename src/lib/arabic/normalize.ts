/**
 * Arabic text normalisation for search (spec §10). Applied both when storing
 * `book_search.normalized_text` and to the user's query, so spelling variants meet:
 * «احمد» = «أحمد», «مقدمه» = «مقدمة», «مُقَدِّمَة» = «مقدمه».
 */

// Tashkeel (fathatan … sukun, Quranic marks), superscript alef, and tatweel.
const DIACRITICS = /[ؐ-ًؚ-ٰٟۖ-ۭـ]/g;
// أ إ آ ٱ → ا
const ALEF_FORMS = /[آأإٱ]/g;
const ARABIC_INDIC_ZERO = 0x0660;
const EXTENDED_INDIC_ZERO = 0x06f0;

export function normalizeArabic(text: string): string {
  return text
    .normalize('NFC')
    .replace(DIACRITICS, '')
    .replace(ALEF_FORMS, 'ا')
    .replace(/ى/g, 'ي') // ى → ي
    .replace(/ة/g, 'ه') // ة → ه
    .replace(/ؤ/g, 'و') // ؤ → و
    .replace(/ئ/g, 'ي') // ئ → ي
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - ARABIC_INDIC_ZERO))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - EXTENDED_INDIC_ZERO))
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}
