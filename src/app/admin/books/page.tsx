import Link from 'next/link';
import { Suspense } from 'react';
import { listAdminBooks } from '@/lib/admin/books';
import { requireAdmin } from '@/lib/auth/session';
import { db } from '@/lib/db/client';
import { STATUS_LABEL } from './status';

export const instant = false;

export const metadata = { title: 'الكتب · لوحة الأدمن', robots: { index: false } };

export default function AdminBooksPage() {
  return (
    <>
      <h1 className="text-4xl font-bold">الكتب</h1>
      <p className="mt-2 text-lg text-earth-soft">عدّل وصف الكتاب وقسمه، أو اخفه من الموقع وارجع انشره.</p>
      <Suspense fallback={<p className="mt-6 text-lg text-earth-soft">نجيب الكتب…</p>}>
        <Books />
      </Suspense>
    </>
  );
}

async function Books() {
  await requireAdmin('/admin/books');
  const books = await listAdminBooks(db);
  return (
    <div className="mt-6 overflow-x-auto">
      <table className="w-full text-start text-lg">
        <thead>
          <tr className="border-b border-clay text-earth-soft">
            <th className="py-2 text-start font-normal">الكتاب</th>
            <th className="py-2 text-start font-normal">القسم</th>
            <th className="py-2 text-start font-normal">الحالة</th>
            <th className="py-2 text-start font-normal">القرّاء</th>
            <th className="py-2" />
          </tr>
        </thead>
        <tbody>
          {books.map((b) => (
            <tr key={b.slug} className="border-b border-sand">
              <td className="py-2 font-bold">{b.title}</td>
              <td className="py-2">{b.sectionName}</td>
              <td className={`py-2 ${b.status === 'published' ? '' : 'font-bold text-ochre-ink'}`}>{STATUS_LABEL[b.status]}</td>
              <td className="py-2">{b.readers}</td>
              <td className="py-2 text-end">
                <Link
                  href={`/admin/books/${b.slug}`}
                  aria-label={`عدّل «${b.title}»`}
                  className="rounded-full border-[1.5px] border-ochre px-4 py-1 font-bold text-ochre-ink hover:bg-sand"
                >
                  عدّل
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
