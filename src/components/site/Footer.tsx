import Link from 'next/link';

export function Footer() {
  return (
    <footer className="mt-16 border-t border-[#D9C29A] bg-sand-light">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <p className="text-2xl font-bold">كان يا ما كان</p>
          <p className="text-lg text-earth-soft">كتب مجانية من التراث العربي، تقرأها هنا أو تنزّلها.</p>
        </div>
        <nav aria-label="روابط أسفل الصفحة" className="flex gap-5 text-lg">
          <Link href="/sections" className="text-earth-soft hover:text-earth hover:underline">
            الأقسام
          </Link>
          <Link href="/search" className="text-earth-soft hover:text-earth hover:underline">
            البحث
          </Link>
        </nav>
      </div>
    </footer>
  );
}
