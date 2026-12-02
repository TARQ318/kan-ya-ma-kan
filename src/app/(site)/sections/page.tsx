import type { Metadata } from 'next';
import Link from 'next/link';
import { Breadcrumbs } from '@/components/site/Breadcrumbs';
import { bookCount } from '@/lib/arabic/plural';
import { cachedSections } from '@/lib/library/cached';

export const metadata: Metadata = {
  title: 'الأقسام · كان يا ما كان',
  description: 'ثمانية أقسام لا تتداخل: السيرة، والثقافة الدينية، والتاريخ الإسلامي والعربي، والملاحم، والأدب، والرحلات، والعلم.',
};

export default async function SectionsPage() {
  const sections = await cachedSections();
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-8 sm:px-6">
      <Breadcrumbs items={[{ href: '/', label: 'الرئيسية' }, { label: 'الأقسام' }]} />
      <h1 className="mt-4 text-5xl font-bold">الأقسام</h1>
      <p className="mt-3 max-w-[38em] text-xl leading-loose text-earth-soft">
        كل كتاب له قسم واحد بس، وكل قسم عنده قاعدة واضحة لِما يدخل فيه، عشان تلقى اللي تبيه بسرعة.
      </p>

      <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {sections.map((s) => (
          <li key={s.slug}>
            <Link
              href={`/sections/${s.slug}`}
              className="group flex h-full flex-col overflow-hidden rounded-2xl border border-[#D9C29A] bg-sand-light shadow-sm motion-safe:transition-transform motion-safe:hover:-translate-y-1 hover:border-ochre"
            >
              <span aria-hidden="true" className="h-3" style={{ background: s.coverColor }} />
              <span className="flex flex-1 flex-col gap-2 p-5">
                <h2 className="text-2xl font-bold group-hover:underline group-hover:underline-offset-4">{s.name}</h2>
                <span className="text-lg leading-relaxed text-earth-soft">{s.description}</span>
                <span className="mt-auto pt-3 text-base">
                  <span className="text-earth-soft">يدخل فيه: </span>
                  {s.rule}
                </span>
                <span className="font-bold text-ochre-ink">{bookCount(s.bookCount)}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
