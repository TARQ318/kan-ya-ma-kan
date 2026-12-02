import Link from 'next/link';
import { pageHref, pageList } from './page-list';

const item = 'flex min-w-11 items-center justify-center rounded-lg px-3 py-1.5 text-lg';

/** «السابقة · 1 2 … 9 · التالية». Renders nothing for a single page. */
export function Pagination({ path, page, pages }: { path: string; page: number; pages: number }) {
  if (pages <= 1) return null;
  return (
    <nav aria-label="الصفحات" className="mt-12 flex justify-center">
      <ul className="flex flex-wrap items-center gap-1.5">
        {page > 1 && (
          <li>
            <Link href={pageHref(path, page - 1)} rel="prev" className={`${item} border border-[#C9A877] hover:border-ochre`}>
              السابقة
            </Link>
          </li>
        )}
        {pageList(page, pages).map((p, i) =>
          p === 'gap' ? (
            <li key={`gap-${i}`} aria-hidden="true" className="px-1 text-earth-soft">
              …
            </li>
          ) : (
            <li key={p}>
              <Link
                href={pageHref(path, p)}
                aria-current={p === page ? 'page' : undefined}
                aria-label={`الصفحة ${p}`}
                className={`${item} ${p === page ? 'bg-ochre font-bold text-[#FFF6E6]' : 'border border-[#C9A877] hover:border-ochre'}`}
              >
                {p}
              </Link>
            </li>
          ),
        )}
        {page < pages && (
          <li>
            <Link href={pageHref(path, page + 1)} rel="next" className={`${item} border border-[#C9A877] hover:border-ochre`}>
              التالية
            </Link>
          </li>
        )}
      </ul>
    </nav>
  );
}
