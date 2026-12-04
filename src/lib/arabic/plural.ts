type Forms = { one: string; two: string; few: string; many: string; hundred: string };

/**
 * Arabic number agreement: 1 واحد, 2 مثنى, 3–10 جمع, 11–99 تمييز مفرد منصوب, and 100s by
 * their last two digits (101 كتاب، 103 كتب، 111 كتابًا).
 */
function agree(n: number, f: Forms): string {
  if (n === 1) return f.one;
  if (n === 2) return f.two;
  const rest = n % 100;
  if (rest >= 3 && rest <= 10) return `${n} ${f.few}`;
  if (rest >= 11) return `${n} ${f.many}`;
  return `${n} ${f.hundred}`;
}

export function bookCount(n: number): string {
  if (n === 0) return 'لا توجد كتب بعد';
  return agree(n, { one: 'كتاب واحد', two: 'كتابان', few: 'كتب', many: 'كتابًا', hundred: 'كتاب' });
}

export const dayCount = (n: number) => agree(n, { one: 'يوم واحد', two: 'يومان', few: 'أيام', many: 'يومًا', hundred: 'يوم' });

export const pageCount = (n: number) =>
  agree(n, { one: 'صفحة واحدة', two: 'صفحتان', few: 'صفحات', many: 'صفحةً', hundred: 'صفحة' });

export const readerCount = (n: number) => agree(n, { one: 'قارئ واحد', two: 'قارئان', few: 'قرّاء', many: 'قارئًا', hundred: 'قارئ' });
