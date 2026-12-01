/** «ت 808هـ / 1406م», or just the calendar we know, or null when neither is known. */
export function deathLabel(hijri: number | null, gregorian: number | null): string | null {
  const parts = [hijri != null && `${hijri}هـ`, gregorian != null && `${gregorian}م`].filter(Boolean);
  return parts.length ? `ت ${parts.join(' / ')}` : null;
}

/** JSON for a <script type="application/ld+json">, with «<» escaped so data can't end the tag. */
export function jsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}
