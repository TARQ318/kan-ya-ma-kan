import type { ChapterInput } from '@/lib/reading/chapters';
import type { Source } from './catalog';
import { blocksToText, checkChapters, htmlToBlocks, splitByHeadings, type Block } from './clean';
import { pageUrl, type Wikisource } from './wikisource';

export type Built = { chapters: ChapterInput[]; sources: { title: string; url: string }[]; warnings: string[] };

const lastPart = (title: string) => title.split('/').at(-1) ?? title;
const hasWords = (text: string) => /\S/.test(text);

/** A page as one chapter, without its title heading repeated at the top. */
function wholePage(title: string, blocks: Block[]): ChapterInput {
  let start = 0;
  while (blocks[start]?.kind === 'heading' && blocks[start].text === title) start++;
  return { title, text: blocksToText(blocks.slice(start)) };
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
export async function buildChapters(source: Source, ws: Wikisource): Promise<Built> {
  let chapters: ChapterInput[] = [];
  let sources: Built['sources'] = [];

  if (source.kind === 'page') {
    const page = await ws.page(source.title);
    const blocks = htmlToBlocks(page.html);
    chapters = source.split ? splitByHeadings(blocks, source.split, 'مقدمة') : [wholePage(lastPart(page.title), blocks)];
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
      const text = blocksToText(blocks);
      if (!hasWords(text)) throw new Error(`«${piece.title}»: ما فيه نص`);
      chapters.push({ title: piece.title, text: `${text}\n\nالمصدر: ${piece.work}، من ويكي مصدر.` });
      if (!sources.some((s) => s.title === page.title)) sources.push({ title: page.title, url: pageUrl(page.title) });
    }
  }

  chapters = chapters.filter((c) => hasWords(c.text)).map((c) => ({ ...c, title: source.rename?.[c.title] ?? c.title }));
  if (!chapters.length) throw new Error('ما لقينا نص في المصدر');
  return { chapters, sources, warnings: checkChapters(chapters) };
}
