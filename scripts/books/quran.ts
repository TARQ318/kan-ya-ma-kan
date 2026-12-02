import { existsSync, readFileSync } from 'node:fs';
import { normalizeArabic } from '@/lib/arabic/normalize';

/**
 * Checks every Qur'an quotation in a book against the verified text of the Tanzil Project
 * (tanzil.net, «simple-clean»), letter by letter after removing diacritics and spelling
 * variants. The Tanzil file is a reference for checking only; it is not published.
 */

export const TANZIL_FILE = '.cache/reference/quran-simple-clean.txt';

export type Ayah = { sura: number; aya: number; text: string };
export type Quran = { ayahs: Ayah[]; byKey: Map<string, Ayah>; joined: string };
export type QuoteRef = { sura: number; from: number; to: number };
export type Quote = { quote: string; ref: QuoteRef | null };
export type QuoteProblem = { quote: string; ref: string | null; expected: string | null };

// prettier-ignore
const SURAS = ['الفاتحة', 'البقرة', 'آل عمران', 'النساء', 'المائدة', 'الأنعام', 'الأعراف', 'الأنفال', 'التوبة', 'يونس', 'هود', 'يوسف', 'الرعد', 'إبراهيم', 'الحجر', 'النحل', 'الإسراء', 'الكهف', 'مريم', 'طه', 'الأنبياء', 'الحج', 'المؤمنون', 'النور', 'الفرقان', 'الشعراء', 'النمل', 'القصص', 'العنكبوت', 'الروم', 'لقمان', 'السجدة', 'الأحزاب', 'سبأ', 'فاطر', 'يس', 'الصافات', 'ص', 'الزمر', 'غافر', 'فصلت', 'الشورى', 'الزخرف', 'الدخان', 'الجاثية', 'الأحقاف', 'محمد', 'الفتح', 'الحجرات', 'ق', 'الذاريات', 'الطور', 'النجم', 'القمر', 'الرحمن', 'الواقعة', 'الحديد', 'المجادلة', 'الحشر', 'الممتحنة', 'الصف', 'الجمعة', 'المنافقون', 'التغابن', 'الطلاق', 'التحريم', 'الملك', 'القلم', 'الحاقة', 'المعارج', 'نوح', 'الجن', 'المزمل', 'المدثر', 'القيامة', 'الإنسان', 'المرسلات', 'النبأ', 'النازعات', 'عبس', 'التكوير', 'الانفطار', 'المطففين', 'الانشقاق', 'البروج', 'الطارق', 'الأعلى', 'الغاشية', 'الفجر', 'البلد', 'الشمس', 'الليل', 'الضحى', 'الشرح', 'التين', 'العلق', 'القدر', 'البينة', 'الزلزلة', 'العاديات', 'القارعة', 'التكاثر', 'العصر', 'الهمزة', 'الفيل', 'قريش', 'الماعون', 'الكوثر', 'الكافرون', 'النصر', 'المسد', 'الإخلاص', 'الفلق', 'الناس'];
/** Other names the old books use. */
const ALIASES: Record<string, number> = {
  'بني إسرائيل': 17,
  'المؤمن': 40,
  'حم السجدة': 41,
  'الدهر': 76,
  'تبت': 111,
  'اللهب': 111,
  'الانشراح': 94,
  'براءة': 9,
  'القتال': 47,
};

/** For comparing words only: normalised Arabic letters and single spaces. */
const letters = (text: string) =>
  normalizeArabic(text)
    .replace(/[^ء-ي ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const SURA_BY_NAME = new Map<string, number>([
  ...SURAS.map((name, i) => [letters(name), i + 1] as const),
  ...Object.entries(ALIASES).map(([name, n]) => [letters(name), n] as const),
]);

export function suraNumber(name: string): number | null {
  return SURA_BY_NAME.get(letters(name).replace(/^سوره /, '')) ?? null;
}

/** Tanzil's «sura|aya|text» file; comment lines start with #. */
export function parseTanzil(raw: string): Quran {
  const ayahs = raw
    .split('\n')
    .filter((line) => /^\d+\|\d+\|/.test(line))
    .map((line) => {
      const [sura, aya, ...text] = line.split('|');
      return { sura: Number(sura), aya: Number(aya), text: text.join('|').trim() };
    });
  return {
    ayahs,
    byKey: new Map(ayahs.map((a) => [`${a.sura}:${a.aya}`, a])),
    joined: ` ${ayahs.map((a) => letters(a.text)).join(' ')} `,
  };
}

export function loadQuran(file = TANZIL_FILE): Quran | null {
  return existsSync(file) ? parseTanzil(readFileSync(file, 'utf8')) : null;
}

const REF = String.raw`[\[(]\s*([؀-ۿ ]+?)\s*:?\s*(\d+)(?:\s*-\s*(\d+))?\s*[\])]`;
const REF_AFTER = new RegExp(String.raw`^\s*[.،]?\s*${REF}`);
const REF_BEFORE = new RegExp(String.raw`${REF}\s*:?\s*$`);

function toRef(m: RegExpMatchArray | null): QuoteRef | null {
  if (!m) return null;
  const sura = suraNumber(m[1]);
  if (!sura) return null;
  const from = Number(m[2]);
  return { sura, from, to: m[3] ? Number(m[3]) : from };
}

/** Quotations in {…} or ﴿…﴾, with the reference written after them «[العنكبوت: 26]» or before them «(محمد 19):». */
export function findQuranQuotes(text: string): Quote[] {
  const quotes: Quote[] = [];
  for (const m of text.matchAll(/[{﴿]([^{}﴿﴾]+)[}﴾]/g)) {
    const start = m.index ?? 0;
    const end = start + m[0].length;
    const ref = toRef(text.slice(end, end + 60).match(REF_AFTER)) ?? toRef(text.slice(Math.max(0, start - 60), start).match(REF_BEFORE));
    quotes.push({ quote: m[1].trim(), ref });
  }
  return quotes;
}

const MIN_WORDS = 3;

/**
 * The consonant skeleton: no long vowels, hamza seats or spaces, and ة/ه read as ت. Two texts
 * with the same skeleton differ only in spelling convention (the Mushaf writes «تترى»,
 * «كل ما» and «نعمت» where books write «تترا», «كلما» and «نعمة»).
 */
const skeleton = (text: string) => letters(text).replace(/[اويء ]/g, '').replace(/ه/g, 'ت');

/**
 * Same skeleton inside one ayah (or two in a row), and the quote starts and ends on whole
 * words of it, so a dropped letter at either end («أولئك» for «أولئكم») is not a variant.
 */
function isVariant(quran: Quran, part: string): boolean {
  const shape = skeleton(part);
  const words = part.split(' ');
  const [first, last] = [skeleton(words[0]), skeleton(words[words.length - 1])];
  for (let i = 0; i < quran.ayahs.length; i++) {
    const window = quran.ayahs[i].text + (quran.ayahs[i + 1] ? ` ${quran.ayahs[i + 1].text}` : '');
    if (!skeleton(window).includes(shape)) continue;
    const shapes = letters(window).split(' ').map(skeleton);
    if (shapes.includes(first) && shapes.includes(last)) return true;
  }
  return false;
}

const refLabel = (sura: number, from: number, to = from) => `${SURAS[sura - 1]} ${from}${to !== from ? `-${to}` : ''}`;

/** The ayah a quote without a reference is closest to: one that contains it, or else the most words in common. */
function closestAyah(quran: Quran, part: string): Ayah | null {
  const shape = skeleton(part);
  const within = quran.ayahs.find((a) => skeleton(a.text).includes(shape));
  if (within) return within;
  const words = new Set(letters(part).split(' '));
  let best: Ayah | null = null;
  let bestShare = 0.5;
  for (const a of quran.ayahs) {
    const share = letters(a.text).split(' ').filter((w) => words.has(w)).length / words.size;
    if (share > bestShare) [best, bestShare] = [a, share];
  }
  return best;
}

/**
 * A quote is right when each of its parts (cut at «…» or «...») appears word for word in the
 * verified text, and a variant when it only differs in spelling convention. Anything else is a
 * problem, shown next to the ayah it should be. Quotes under three words are too short to tell.
 */
export function checkQuotes(quotes: Quote[], quran: Quran): { checked: number; problems: QuoteProblem[]; variants: QuoteProblem[] } {
  let checked = 0;
  const problems: QuoteProblem[] = [];
  const variants: QuoteProblem[] = [];
  const shapes = skeleton(quran.joined);
  for (const { quote, ref } of quotes) {
    if (letters(quote).split(' ').length < MIN_WORDS) continue;
    checked++;
    const parts = quote
      .split(/\.{3}|…/)
      .map(letters)
      .filter((p) => p.split(' ').length >= 2);
    if (parts.every((p) => quran.joined.includes(` ${p} `))) continue;

    let label: string | null = null;
    let expected: string | null = null;
    if (ref) {
      label = refLabel(ref.sura, ref.from, ref.to);
      const texts = Array.from({ length: ref.to - ref.from + 1 }, (_, i) => quran.byKey.get(`${ref.sura}:${ref.from + i}`)?.text);
      expected = texts.filter(Boolean).join(' ') || null;
    } else {
      const ayah = closestAyah(quran, parts[0] ?? quote);
      if (ayah) [label, expected] = [refLabel(ayah.sura, ayah.aya), ayah.text];
    }
    const entry = { quote, ref: label, expected };
    if (parts.every((p) => shapes.includes(skeleton(p)) && isVariant(quran, p))) variants.push(entry);
    else problems.push(entry);
  }
  return { checked, problems, variants };
}
