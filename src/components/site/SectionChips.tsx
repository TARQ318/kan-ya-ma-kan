import Link from 'next/link';
import { cachedSections } from '@/lib/library/cached';

/** The eight sections as chips, each with its colour dot. */
export async function SectionChips() {
  const sections = await cachedSections();
  return (
    <nav aria-label="أقسام المكتبة">
      <ul className="flex flex-wrap gap-2">
        {sections.map((s) => (
          <li key={s.slug}>
            <Link
              href={`/sections/${s.slug}`}
              className="flex items-center gap-2 rounded-full border border-[#C9A877] bg-sand-light/60 px-4 py-1.5 text-lg hover:border-ochre hover:bg-sand-light"
            >
              <span aria-hidden="true" className="size-2.5 rounded-full" style={{ background: s.coverColor }} />
              {s.name}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
