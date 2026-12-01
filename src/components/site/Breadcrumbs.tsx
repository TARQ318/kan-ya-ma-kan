import Link from 'next/link';

type Crumb = { href?: string; label: string };

/** «الرئيسية ‹ الأقسام ‹ التاريخ العربي». The last crumb is the current page. */
export function Breadcrumbs({ items }: { items: Crumb[] }) {
  return (
    <nav aria-label="مسار الصفحة" className="text-lg text-earth-soft">
      <ol className="flex flex-wrap items-center gap-x-2">
        {items.map((c, i) => (
          <li key={c.label} className="flex items-center gap-x-2">
            {i > 0 && <span aria-hidden="true">‹</span>}
            {c.href ? (
              <Link href={c.href} className="hover:text-earth hover:underline hover:underline-offset-4">
                {c.label}
              </Link>
            ) : (
              <span aria-current="page" className="text-earth">
                {c.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
