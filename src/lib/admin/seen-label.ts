import { dayCount } from '@/lib/arabic/plural';

const DAY_MS = 24 * 60 * 60 * 1000;
const DATE = new Intl.DateTimeFormat('ar-SA-u-ca-gregory-nu-latn', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' });

/** «اليوم», «أمس», «قبل 3 أيام» for the last month, then the date. Both days are `YYYY-MM-DD` (Riyadh). */
export function seenLabel(day: string | null, today: string): string {
  if (!day) return 'ما ندري';
  const ago = Math.round((Date.parse(today) - Date.parse(day)) / DAY_MS);
  if (ago <= 0) return 'اليوم';
  if (ago === 1) return 'أمس';
  if (ago === 2) return 'قبل يومين';
  if (ago <= 30) return `قبل ${dayCount(ago)}`;
  return DATE.format(new Date(Date.parse(day)));
}
