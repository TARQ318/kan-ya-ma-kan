import type { ReactNode } from 'react';
import { Breadcrumbs } from './Breadcrumbs';

/** A plain reading page (about, contact, privacy, terms): breadcrumb, title, comfortable text. */
export function ProsePage({ title, crumb, updated, children }: { title: string; crumb: string; updated?: string; children: ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 pt-8 sm:px-6">
      <Breadcrumbs items={[{ href: '/', label: 'الرئيسية' }, { label: crumb }]} />
      <h1 className="mt-4 text-5xl leading-tight font-bold">{title}</h1>
      {updated && <p className="mt-2 text-base text-earth-soft">آخر تحديث: {updated}</p>}
      <div className="mt-6 space-y-5 text-xl leading-loose [&_a]:text-ochre-ink [&_a]:underline [&_a]:underline-offset-4 [&_h2]:mt-10 [&_h2]:text-2xl [&_h2]:font-bold [&_li]:ms-6 [&_li]:list-disc">
        {children}
      </div>
    </main>
  );
}
