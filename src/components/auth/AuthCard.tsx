import Link from 'next/link';
import type { ReactNode } from 'react';

export function AuthCard({ title, children, footer }: { title: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <main className="flex flex-1 items-start justify-center px-4 py-10 sm:items-center">
      <div className="w-full max-w-md">
        <Link href="/" className="mb-6 block text-center text-3xl font-bold text-earth">
          كان يا ما كان
        </Link>
        <section className="rounded-2xl border border-[#D9C29A] bg-sand-light p-6 shadow-[0_10px_30px_-18px_rgba(59,42,28,0.45)] sm:p-8">
          <h1 className="mb-6 text-3xl font-bold">{title}</h1>
          {children}
        </section>
        {footer ? <div className="mt-5 text-center text-lg text-earth-soft">{footer}</div> : null}
      </div>
    </main>
  );
}
