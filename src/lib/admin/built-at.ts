const RIYADH = 'Asia/Riyadh';
const DAY = new Intl.DateTimeFormat('ar-SA-u-ca-gregory-nu-latn', { timeZone: RIYADH, day: 'numeric', month: 'long', year: 'numeric' });
const TIME = new Intl.DateTimeFormat('ar-SA-u-nu-latn', { timeZone: RIYADH, hour: 'numeric', minute: '2-digit', hour12: true });

/** «5 ديسمبر 2026، الساعة 5:10 م»: when the version people see now was built (Riyadh time). */
export function builtAtLabel(iso: string | undefined): string | null {
  const date = iso ? new Date(iso) : null;
  if (!date || Number.isNaN(date.getTime())) return null;
  return `${DAY.format(date)}، الساعة ${TIME.format(date)}`;
}
