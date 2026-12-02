import Link from 'next/link';
import { cacheLife } from 'next/cache';
import { SITE_NAME } from '@/lib/site';
import { Crenellations } from './Crenellations';

const link = 'text-earth-soft hover:text-earth hover:underline underline-offset-4';

const COLUMNS = [
  {
    title: 'المكتبة',
    links: [
      { href: '/', label: 'الرئيسية' },
      { href: '/sections', label: 'الأقسام' },
      { href: '/search', label: 'البحث' },
    ],
  },
  {
    title: 'عن الموقع',
    links: [
      { href: '/about', label: 'عن المكتبة' },
      { href: '/contact', label: 'تواصل معنا' },
      { href: '/privacy', label: 'سياسة الخصوصية' },
      { href: '/terms', label: 'شروط الاستخدام' },
    ],
  },
];

export function Footer() {
  return (
    <footer className="mt-16 bg-sand-light">
      <Crenellations />
      <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 pt-10 pb-6 sm:grid-cols-[1.4fr_1fr_1fr] sm:px-6">
        <div>
          <p className="text-2xl font-bold">{SITE_NAME}</p>
          <p className="mt-2 max-w-sm text-lg leading-relaxed text-earth-soft">
            كتب مجانية من التراث العربي: سيرة وتاريخ وملاحم وأدب، تقرأها كاملة هنا متى ما حبيت.
          </p>
        </div>
        {COLUMNS.map((col) => (
          <nav key={col.title} aria-label={col.title}>
            <p className="mb-3 text-lg font-bold">{col.title}</p>
            <ul className="flex flex-col gap-2 text-lg">
              {col.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className={link}>
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="mx-auto w-full max-w-6xl border-t border-[#D9C29A] px-4 py-4 text-base text-earth-soft sm:px-6">
        <Copyright />
        <span className="mx-2" aria-hidden="true">
          ·
        </span>
        النصوص من مصادر مفتوحة، ولكل كتاب مصدره ورخصته.
      </div>
    </footer>
  );
}

/** Cached for a day, so pages stay static and the year still rolls over on its own. */
async function Copyright() {
  'use cache';
  cacheLife('days');
  return <span>© {new Date().getFullYear()} {SITE_NAME}</span>;
}
