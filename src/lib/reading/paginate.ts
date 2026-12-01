/**
 * Splits a text into fixed pages of about 250 words (spec §6: a page is a unit of
 * ~250 words, not a screen), so page numbers, progress and the daily goal match on every
 * device.
 *
 * Paragraphs (separated by blank lines) stay whole where possible, and a page closes once
 * it reaches `wordsPerPage`. A page never passes `wordsPerPage * 1.4` unless one sentence
 * is longer than that. An over-long paragraph splits at sentence ends (. ؟ ! ؛ ?), and a
 * sentence that is still too long splits into `wordsPerPage`-word pieces. Within a page,
 * paragraphs are joined with a blank line.
 */
export function paginate(text: string, wordsPerPage = 250): string[] {
  const maxWords = Math.floor(wordsPerPage * 1.4);
  const paragraphs = text
    .split(/\n\s*\n/)
    .map((p) => p.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  // Pieces small enough to place; `para` remembers which paragraph a piece came from.
  const pieces: { para: number; words: string[] }[] = [];
  paragraphs.forEach((paragraph, para) => {
    const words = paragraph.split(' ');
    if (words.length <= maxWords) {
      pieces.push({ para, words });
      return;
    }
    for (const chunk of splitLongParagraph(paragraph, wordsPerPage, maxWords)) pieces.push({ para, words: chunk });
  });

  const pages: string[] = [];
  let current: { para: number; words: string[] }[] = [];
  let size = 0;
  const close = () => {
    if (current.length) pages.push(render(current));
    current = [];
    size = 0;
  };
  for (const piece of pieces) {
    if (size > 0 && size + piece.words.length > maxWords) close();
    current.push(piece);
    size += piece.words.length;
    if (size >= wordsPerPage) close();
  }
  close();
  return pages;
}

/** Sentences packed up to `maxWords`; a sentence longer than that becomes word chunks. */
function splitLongParagraph(paragraph: string, wordsPerPage: number, maxWords: number): string[][] {
  const sentences = paragraph.split(/(?<=[.؟!؛?])\s+/).map((s) => s.split(' '));
  const chunks: string[][] = [];
  let chunk: string[] = [];
  for (const sentence of sentences) {
    if (sentence.length > maxWords) {
      if (chunk.length) chunks.push(chunk);
      chunk = [];
      for (let i = 0; i < sentence.length; i += wordsPerPage) chunks.push(sentence.slice(i, i + wordsPerPage));
      continue;
    }
    if (chunk.length && chunk.length + sentence.length > maxWords) {
      chunks.push(chunk);
      chunk = [];
    }
    chunk = chunk.concat(sentence);
    if (chunk.length >= wordsPerPage) {
      chunks.push(chunk);
      chunk = [];
    }
  }
  if (chunk.length) chunks.push(chunk);
  return chunks;
}

/** Pieces of the same paragraph join with a space; different paragraphs with a blank line. */
function render(pieces: { para: number; words: string[] }[]): string {
  let out = '';
  pieces.forEach((piece, i) => {
    if (i > 0) out += piece.para === pieces[i - 1].para ? ' ' : '\n\n';
    out += piece.words.join(' ');
  });
  return out;
}
