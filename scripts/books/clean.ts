import { HTMLElement, NodeType, parse, type Node } from 'node-html-parser';
import type { ChapterInput } from '@/lib/reading/chapters';

/**
 * Turns a Wikisource page (the HTML of the MediaWiki parse API) into reading blocks:
 * paragraphs, verses and headings. Everything that isn't the author's text goes: the
 * page header, contents box, edit links, images, tables, and the footnotes and page
 * markers that modern printed editions add (spec §3: editors' notes have rights).
 */

export type Block = { kind: 'heading'; level: 2 | 3 | 4; text: string } | { kind: 'para'; text: string } | { kind: 'verse'; text: string };

const DROP =
  'style, script, .ws-noexport, .noprint, .wst-header, .mw-editsection, #toc, .toc, sup.reference, .reference, ol.references, .mw-references-wrap, table, figure, img, .metadata';
const BLOCK_TAGS = new Set(['P', 'DIV', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'UL', 'OL', 'LI', 'DL', 'DD', 'DT', 'BLOCKQUOTE', 'CENTER', 'SECTION']);
const HEADING_LEVEL: Record<string, 2 | 3 | 4> = { H2: 2, H3: 3, H4: 4, H5: 4, H6: 4 };
const VERSE_JOIN = ' … ';

/** Sections that are the wiki's, not the author's. */
const WIKI_SECTIONS = new Set([
  'وصلات خارجية',
  'انظر أيضا',
  'انظر أيضًا',
  'مراجع',
  'المراجع',
  'هوامش',
  'الهوامش',
  'فهرس',
  'الفهرس',
  'فهرست',
  'طبعات',
  'الأجزاء',
  'الاجزاء',
]);
/** A word with Latin letters or stray symbols and no Arabic letter: scanning noise in an Arabic book. */
const NOISE = /^[^؀-ۿ]*[A-Za-z~^*À-ɏ][^؀-ۿ]*$/;

/** Invisible marks, editors' footnote numbers, page markers and scanning noise out; spaces collapsed. */
function tidy(text: string): string {
  return text
    .replace(/[​-‏‪-‮⁠﻿]/g, '')
    .replace(/ /g, ' ')
    .replace(/\[\d+\]/g, '')
    .replace(/\(ص\s*\d+\)/g, '')
    .replace(/(?<=[.،:؛!؟])\(\d{1,3}\)/g, '') // a footnote number glued to the end of a sentence
    .replace(/={2,}/g, '')
    .replace(/[←→]/g, ' ')
    .replace(/ـ/g, '') // kashida: print stretching, not text
    .split(/\s+/)
    .filter((word) => !NOISE.test(word))
    .join(' ')
    .trim();
}

/** Without the wiki's own sections, each up to the next heading of its level or above. */
function withoutWikiSections(blocks: Block[]): Block[] {
  const out: Block[] = [];
  let skipping: number | null = null;
  for (const b of blocks) {
    if (b.kind === 'heading' && skipping !== null && b.level <= skipping) skipping = null;
    if (b.kind === 'heading' && skipping === null && WIKI_SECTIONS.has(b.text)) skipping = b.level;
    if (skipping === null) out.push(b);
  }
  return out;
}

const isElement = (node: Node): node is HTMLElement => node.nodeType === NodeType.ELEMENT_NODE;
const hasBlockChild = (el: HTMLElement) => el.childNodes.some((c) => isElement(c) && BLOCK_TAGS.has(c.tagName));

/**
 * Older Wikisource poems are a table of two short cells per row (first half | second half).
 * Such a table becomes verse divs before tables are dropped; any other table is not text.
 */
function versesFromPoemTables(root: HTMLElement) {
  for (const table of root.querySelectorAll('table')) {
    const rows = table.querySelectorAll('tr').map((tr) => tr.querySelectorAll('td').map((td) => tidy(td.text)));
    const filled = rows.filter((cells) => cells.some(Boolean));
    const isPoem = filled.length > 0 && filled.every((cells) => cells.length === 2 && cells.every((c) => c && c.split(' ').length <= 15));
    if (!isPoem) continue;
    const verses = filled.map(([first, second]) => `<div class="abyat-sdr">${first}</div><div class="abyat-ajz">${second}</div>`);
    table.replaceWith(`<div>${verses.join('')}</div>`);
  }
}

export function htmlToBlocks(html: string): Block[] {
  const root = parse(html);
  versesFromPoemTables(root);
  for (const el of root.querySelectorAll(DROP)) el.remove();

  const blocks: Block[] = [];
  let firstHalf: string | null = null; // a verse's first half, waiting for its second

  const push = (block: Block) => {
    if (block.text) blocks.push(block);
  };
  const paragraphs = (el: HTMLElement) => {
    for (const piece of el.innerHTML.split(/<br\s*\/?>/i)) {
      const line = parse(piece);
      const text = tidy(line.text);
      const links = line.querySelectorAll('a[href^="/wiki/"]');
      if (links.length === 1 && tidy(links[0].text) === text) continue; // a line that is only a link: navigation
      push({ kind: 'para', text });
    }
  };

  const walk = (node: Node) => {
    if (node.nodeType === NodeType.TEXT_NODE) {
      push({ kind: 'para', text: tidy(node.text) });
      return;
    }
    if (!isElement(node)) return;
    const level = HEADING_LEVEL[node.tagName];
    if (level) return push({ kind: 'heading', level, text: tidy(node.text) });
    if (node.classList.contains('abyat-sdr')) {
      firstHalf = tidy(node.text);
      return;
    }
    if (node.classList.contains('abyat-ajz')) {
      const second = tidy(node.text);
      push({ kind: 'verse', text: firstHalf ? `${firstHalf}${VERSE_JOIN}${second}` : second });
      firstHalf = null;
      return;
    }
    if (!hasBlockChild(node)) return paragraphs(node);
    node.childNodes.forEach(walk);
  };
  root.childNodes.forEach(walk);
  return withoutWikiSections(blocks);
}

export function blocksToText(blocks: Block[]): string {
  return blocks.map((b) => b.text).join('\n\n');
}

const wordCount = (text: string) => text.split(/\s+/).filter(Boolean).length;

/**
 * A heading at `level` or above starts a chapter; deeper headings stay in the text. What
 * comes before the first heading becomes its own chapter (`introTitle`) when it has 30
 * words or more, and otherwise opens the first chapter. Chapters without words are dropped.
 */
export function splitByHeadings(blocks: Block[], level: 2 | 3, introTitle: string): ChapterInput[] {
  const intro: Block[] = [];
  const chapters: { title: string; blocks: Block[] }[] = [];
  for (const block of blocks) {
    if (block.kind === 'heading' && block.level <= level) chapters.push({ title: block.text, blocks: [] });
    else (chapters.at(-1)?.blocks ?? intro).push(block);
  }

  const out = chapters.map((c) => ({ title: c.title, text: blocksToText(c.blocks) })).filter((c) => wordCount(c.text) > 0);
  const introText = blocksToText(intro);
  if (!wordCount(introText)) return out;
  if (wordCount(introText) >= 30 || !out.length) return [{ title: introTitle, text: introText }, ...out];
  out[0] = { ...out[0], text: `${introText}\n\n${out[0].text}` };
  return out;
}

/** «[العنكبوت: 26]», «[الذاريات: 35- 36]»: a Qur'an reference belongs to the text. */
const QURAN_REFERENCE = /\[\s*[؀-ۿ ]+:\s*\d+(\s*-\s*\d+)?\s*\]/g;

/** Warnings for the import report: what a person should look at before approving a book. */
export function checkChapters(chapters: ChapterInput[]): string[] {
  const warnings: string[] = [];
  for (const { title, text } of chapters) {
    const words = wordCount(text);
    if (words < 30) warnings.push(`«${title}»: أقل من 30 كلمة (${words})`);
    if (/[[\]]/.test(text.replace(QURAN_REFERENCE, ''))) warnings.push(`«${title}»: فيه أقواس مربعة`);
    const letters = text.replace(/\s/g, '').length;
    if (letters && (text.match(/[A-Za-z]/g)?.length ?? 0) / letters > 0.02) warnings.push(`«${title}»: فيه حروف لاتينية كثيرة`);
  }
  return warnings;
}
