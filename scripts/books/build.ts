import { normalizeArabic } from '@/lib/arabic/normalize';
import type { ChapterInput } from '@/lib/reading/chapters';
import type { Source } from './catalog';
import { blocksToText, checkChapters, htmlToBlocks, splitByHeadings, type Block } from './clean';
import { loadQuran, repairRefs, TANZIL_FILE, type Quran } from './quran';
import { pageUrl, type Wikisource } from './wikisource';

export type Built = { chapters: ChapterInput[]; sources: { title: string; url: string }[]; warnings: string[] };

const lastPart = (title: string) => title.split('/').at(-1) ?? title;
const hasWords = (text: string) => /\S/.test(text);

/** Without the title repeated at the top (as a heading or a line, with or without diacritics). */
function withoutTitle(title: string, blocks: Block[]): Block[] {
  const same = (text: string) => normalizeArabic(text) === normalizeArabic(title);
  let start = 0;
  while (blocks[start] && blocks[start].kind !== 'verse' && same(blocks[start].text)) start++;
  return blocks.slice(start);
}

/**
 * Where a section title sits in a paragraph: the whole paragraph, its start («قصة فلان: …»),
 * or after a sentence inside it («… إليه. رسالة فلان …»), or anywhere with a colon after it. -1 when it is not there.
 */
function titleAt(text: string, title: string): number {
  if (text === title || text.startsWith(`${title}:`) || text.startsWith(`${title} `)) return 0;
  const escaped = title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const inside = text.search(new RegExp(`[.:؟!] ${escaped}(?:[ :]|$)| ${escaped}:`));
  return inside < 0 ? -1 : text.indexOf(title, inside);
}

/** A page as one chapter. */
const wholePage = (title: string, blocks: Block[]): ChapterInput => ({ title, text: blocksToText(withoutTitle(title, blocks)) });

/** The paragraphs before the first one that starts with `marker`. */
function cut(text: string, marker: string): string {
  const paragraphs = text.split('\n\n');
  const at = paragraphs.findIndex((p) => p.startsWith(marker));
  return (at < 0 ? paragraphs : paragraphs.slice(0, at)).join('\n\n');
}

/** The blocks under `heading`, up to the next heading of the same level or above. */
function section(blocks: Block[], heading: string): Block[] | null {
  const at = blocks.findIndex((b) => b.kind === 'heading' && b.text === heading);
  if (at < 0) return null;
  const level = (blocks[at] as Extract<Block, { kind: 'heading' }>).level;
  const end = blocks.findIndex((b, i) => i > at && b.kind === 'heading' && b.level <= level);
  return blocks.slice(at + 1, end < 0 ? undefined : end);
}

async function pageChapters(ws: Wikisource, title: string, split?: 2 | 3, name?: string) {
  const page = await ws.page(title);
  const blocks = htmlToBlocks(page.html);
  name ??= lastPart(page.title);
  return split ? splitByHeadings(blocks, split, name) : [wholePage(name, blocks)];
}

/** Fetches a catalog source and turns it into chapters, ready for `saveChapters`. */
export async function buildChapters(source: Source, ws: Wikisource, options: { quran?: Quran } = {}): Promise<Built> {
  let chapters: ChapterInput[] = [];
  let sources: Built['sources'] = [];

  if (source.kind === 'page') {
    const page = await ws.page(source.title);
    let blocks = htmlToBlocks(page.html);
    let split = source.split;
    if (source.headings) {
      for (const title of source.headings) {
        const at = blocks.findIndex((b) => b.kind === 'para' && titleAt(b.text, title) >= 0);
        if (at < 0) throw new Error(`ما لقينا العنوان «${title}» في «${source.title}»`);
        const text = blocks[at].text;
        const start = titleAt(text, title);
        const before = text.slice(0, start).trim();
        const after = text.slice(start + title.length).replace(/^\s*:?\s*/, '');
        const parts: Block[] = [{ kind: 'heading', level: 2, text: title }];
        if (before) parts.unshift({ kind: 'para', text: before });
        if (after) parts.push({ kind: 'para', text: after });
        blocks = [...blocks.slice(0, at), ...parts, ...blocks.slice(at + 1)];
      }
      split = 2;
    }
    chapters = split ? splitByHeadings(blocks, split, 'مقدمة') : [wholePage(lastPart(page.title), blocks)];
    sources = [{ title: page.title, url: pageUrl(page.title) }];
  } else if (source.kind === 'index') {
    const links = await ws.indexLinks(source.title);
    if (!links.length) throw new Error(`«${source.title}»: الفهرس ما فيه روابط لصفحات الكتاب`);
    for (const link of links) chapters.push(...(await pageChapters(ws, link, source.split)));
    sources = [{ title: source.title, url: pageUrl(source.title) }];
  } else if (source.kind === 'parts') {
    for (const part of source.parts) chapters.push(...(await pageChapters(ws, part.page, part.split, part.title)));
    sources = [{ title: source.title, url: pageUrl(source.title) }];
  } else {
    for (const piece of source.pieces) {
      const page = await ws.page(piece.page);
      let blocks = htmlToBlocks(page.html);
      if (piece.heading) {
        const found = section(blocks, piece.heading);
        if (!found) throw new Error(`لم نجد «${piece.heading}» في «${piece.page}»`);
        blocks = found;
      }
      const text = blocksToText(withoutTitle(piece.title, blocks));
      if (!hasWords(text)) throw new Error(`«${piece.title}»: ما فيه نص`);
      chapters.push({ title: piece.title, text: `${text}\n\nالمصدر: ${piece.work}، من ويكي مصدر.` });
      if (!sources.some((s) => s.title === page.title)) sources.push({ title: page.title, url: pageUrl(page.title) });
    }
  }

  chapters = chapters
    .map((c) => ({ title: source.rename?.[c.title] ?? c.title, text: source.cutAt ? cut(c.text, source.cutAt) : c.text }))
    .filter((c) => hasWords(c.text));
  for (const fix of source.fixes ?? []) {
    const found = chapters.reduce((n, c) => n + c.text.split(fix.find).length - 1, 0);
    if (found !== 1) throw new Error(`التصحيح «${fix.find}» لقيناه ${found} ${found >= 3 && found <= 10 ? 'مرات' : 'مرة'}، والمفروض مرة وحدة`);
    chapters = chapters.map((c) => ({ ...c, text: c.text.replace(fix.find, () => fix.replace) }));
  }
  if (!chapters.length) throw new Error('ما لقينا نص في المصدر');

  const warnings: string[] = [];
  if (source.repairQuranRefs) {
    const quran = options.quran ?? loadQuran();
    if (!quran) throw new Error(`تصحيح مراجع الآيات يحتاج ملف القرآن المدقق: ${TANZIL_FILE}`);
    let repaired = 0;
    chapters = chapters.map((c) => {
      const result = repairRefs(c.text, quran);
      repaired += result.repaired;
      warnings.push(...result.dropped.map((d) => `«${c.title}»: شلنا مرجع ما تأكدنا منه: ${d}`));
      return { ...c, text: result.text };
    });
    warnings.push(`صححنا ${repaired} مرجع آية من المصحف المدقق`);
  }
  return { chapters, sources, warnings: [...warnings, ...checkChapters(chapters)] };
}
