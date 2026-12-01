import Link from 'next/link';

const footerLink = 'text-earth-soft hover:text-earth hover:underline';

export function Footer() {
  return (
    <footer className="mt-16 border-t border-[#D9C29A] bg-sand-light">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <p className="text-2xl font-bold">كان يا ما كان</p>
          <p className="text-lg text-earth-soft">كتب مجانية من التراث العربي، تقرأها هنا متى ما حبيت.</p>
        </div>
        <nav aria-label="روابط أسفل الصفحة" className="flex flex-wrap gap-x-5 gap-y-2 text-lg">
          <Link href="/sections" className={footerLink}>
            الأقسام
          </Link>
          <Link href="/search" className={footerLink}>
            البحث
          </Link>
          {/* A full page load on purpose: the intro gate runs before the first paint. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/?intro=1" className={footerLink}>
            شاهد المشهد الافتتاحي
          </a>
        </nav>
      </div>
    </footer>
  );
}
