/**
 * «كتاب» with Arabic number agreement: 1 واحد, 2 مثنى, 3–10 جمع, 11–99 تمييز مفرد منصوب,
 * and 100s by their last two digits (101 كتاب، 103 كتب، 111 كتابًا).
 */
export function bookCount(n: number): string {
  if (n === 0) return 'لا توجد كتب بعد';
  if (n === 1) return 'كتاب واحد';
  if (n === 2) return 'كتابان';
  const rest = n % 100;
  if (rest >= 3 && rest <= 10) return `${n} كتب`;
  if (rest >= 11) return `${n} كتابًا`;
  return `${n} كتاب`;
}
