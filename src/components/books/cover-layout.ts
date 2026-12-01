/** Pure helpers for <BookCover />, kept apart so they can be unit-tested. */

export const ORNAMENTS = ['star', 'arch', 'lattice', 'rosette'] as const;
export type Ornament = (typeof ORNAMENTS)[number];

/** Same slug → same ornament, on every render and every server. */
export function ornamentFor(slug: string): Ornament {
  let hash = 0;
  for (const ch of slug) hash = (hash * 31 + ch.codePointAt(0)!) >>> 0;
  return ORNAMENTS[hash % ORNAMENTS.length];
}

/**
 * Breaks a title into at most `maxLines` lines of about `maxChars` characters, on word
 * boundaries (SVG text does not wrap). Anything left over ends the last line with «…».
 */
export function wrapTitle(title: string, maxChars = 13, maxLines = 3): string[] {
  const words = title.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (next.length <= maxChars || !current) {
      current = next;
      continue;
    }
    lines.push(current);
    current = word;
  }
  if (current) lines.push(current);
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  kept[maxLines - 1] = `${kept[maxLines - 1]}…`;
  return kept;
}
