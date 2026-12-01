import Link from 'next/link';

export const metadata = { title: 'الصفحة غير موجودة · كان يا ما كان' };

export default function NotFound() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
      <h1 className="text-5xl font-bold">هذي الصفحة مو موجودة</h1>
      <p className="text-xl text-earth-soft">يمكن الرابط قديم أو فيه خطأ.</p>
      <Link href="/" className="rounded-lg bg-ochre px-5 py-2.5 text-xl font-bold text-[#FFF6E6] hover:bg-[#7E4625]">
        ارجع للرئيسية
      </Link>
    </main>
  );
}
