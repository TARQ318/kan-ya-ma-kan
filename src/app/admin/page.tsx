import { Suspense } from 'react';
import { getAdminStats } from '@/lib/admin/stats';
import { readerCount } from '@/lib/arabic/plural';
import { requireAdmin } from '@/lib/auth/session';
import { db } from '@/lib/db/client';

export const instant = false;

export const metadata = { title: 'لوحة الأدمن · كان يا ما كان', robots: { index: false } };

export default function AdminPage() {
  return (
    <>
      <h1 className="text-4xl font-bold">لوحة الأدمن</h1>
      <Suspense fallback={<p className="mt-6 text-lg text-earth-soft">نجمع الأرقام…</p>}>
        <Stats />
      </Suspense>
    </>
  );
}

function Stat({ label, value, note }: { label: string; value: number | string; note?: string }) {
  return (
    <div className="rounded-2xl bg-sand-light p-5">
      <dt className="text-lg text-earth-soft">{label}</dt>
      <dd className="mt-1 text-3xl font-bold">{value}</dd>
      {note && <dd className="mt-1 text-base text-earth-soft">{note}</dd>}
    </div>
  );
}

async function Stats() {
  await requireAdmin('/admin');
  const s = await getAdminStats(db, new Date());
  return (
    <div className="mt-8 flex flex-col gap-10">
      <section aria-labelledby="numbers-title">
        <h2 id="numbers-title" className="text-2xl font-bold">
          الأرقام
        </h2>
        <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Stat label="المسجّلين" value={s.users.total} note={`${s.users.newThisWeek} جديد هالأسبوع`} />
          <Stat label="قرأوا اليوم" value={s.readers.today} note={`${s.readers.week} هالأسبوع`} />
          <Stat label="صفحات اليوم" value={s.pages.today} note={`${s.pages.week} هالأسبوع`} />
          <Stat label="إيميلات اليوم" value={`${s.emails.today} من ${s.emails.cap}`} note="بعدها الموقع يوقف الإرسال لين بكرة" />
        </dl>
        <p className="mt-3 text-base text-earth-soft">
          «هالأسبوع» يعني آخر 7 أيام بتوقيت الرياض. عدد الزوار وسرعة الموقع تلقاها في Vercel ← Analytics.
        </p>
      </section>

      <section aria-labelledby="top-title">
        <h2 id="top-title" className="text-2xl font-bold">
          أكثر الكتب قراءة
        </h2>
        {s.topBooks.length ? (
          <ol className="mt-4 flex list-decimal flex-col gap-2 ps-6 text-lg">
            {s.topBooks.map((b) => (
              <li key={b.slug}>
                {b.title} <span className="text-earth-soft">({readerCount(b.readers)})</span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-4 text-lg text-earth-soft">ما أحد فتح كتاب للحين.</p>
        )}
      </section>
    </div>
  );
}
