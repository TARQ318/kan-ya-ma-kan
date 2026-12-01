'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';

const BROWSE = [
  { href: '/', label: 'الرئيسية' },
  { href: '/sections', label: 'الأقسام' },
  { href: '/search', label: 'البحث' },
];

/** «/» is current only on the homepage; other links also cover their sub-pages. */
const isCurrent = (pathname: string, href: string) => (href === '/' ? pathname === '/' : pathname.startsWith(href));

export const navLinkClass = 'rounded-md px-2 py-1 text-xl text-earth-soft hover:text-earth hover:underline underline-offset-8';

/** Main navigation. On phones the links fold behind «القائمة». `account` is the session-aware part from the server. */
export function SiteNav({ account }: { account: ReactNode }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  // Close the folded menu after navigating.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setOpen(false), [pathname]);

  return (
    <nav aria-label="القائمة الرئيسية" className="flex flex-col items-end md:flex-row md:items-center">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="site-nav-links"
        onClick={() => setOpen((v) => !v)}
        className="cursor-pointer rounded-lg border border-[#C9A877] px-3 py-1.5 text-lg font-bold md:hidden"
      >
        القائمة
      </button>
      <div
        id="site-nav-links"
        className={`${open ? 'flex' : 'hidden'} absolute inset-x-0 top-full z-20 flex-col gap-2 border-b border-[#D9C29A] bg-sand-light px-4 py-4 shadow-md md:static md:flex md:flex-row md:items-center md:gap-5 md:border-0 md:bg-transparent md:p-0 md:shadow-none`}
      >
        {BROWSE.map((l) => (
          <Link key={l.href} href={l.href} className={navLinkClass} aria-current={isCurrent(pathname, l.href) ? 'page' : undefined}>
            {l.label}
          </Link>
        ))}
        {account}
      </div>
    </nav>
  );
}
