import { Suspense } from 'react';
import { builtAtLabel } from '@/lib/admin/built-at';
import { listRecentMembers, type Member } from '@/lib/admin/members';
import { seenLabel } from '@/lib/admin/seen-label';
import { getAdminStats } from '@/lib/admin/stats';
import { pageCount, readerCount } from '@/lib/arabic/plural';
import { joinDate, type SignInMethod } from '@/lib/auth/account';
import { requireAdmin } from '@/lib/auth/session';
import { db } from '@/lib/db/client';
import { riyadhDay } from '@/lib/reading/day';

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
  const now = new Date();
  const [s, members] = await Promise.all([getAdminStats(db, now), listRecentMembers(db)]);
  const builtAt = builtAtLabel(process.env.SITE_BUILT_AT);
  return (
    <div className="mt-2 flex flex-col gap-10">
      <p className="text-lg text-earth-soft">
        {builtAt ? (
          <>
            آخر تحديث للموقع: <span className="font-bold text-earth">{builtAt}</span>.
          </>
        ) : (
          'ما نعرف متى آخر تحديث.'
        )}{' '}
        وكل التحديثات في Vercel ← Deployments.
      </p>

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

      <Members members={members} today={riyadhDay(now)} />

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

const METHOD_LABEL: Record<SignInMethod, string> = { email: 'الإيميل', google: 'Google' };

function Members({ members, today }: { members: Member[]; today: string }) {
  return (
    <section aria-labelledby="members-title">
      <h2 id="members-title" className="text-2xl font-bold">
        آخر المسجّلين
      </h2>
      <p className="mt-1 text-base text-earth-soft">
        الأحدث فوق، لين 20 حسابًا. «آخر زيارة» تقريبية باليوم، والإيميل مخفي نصّه عشان لو صوّرت الشاشة.
      </p>
      {members.length ? (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-start text-lg [&_td]:whitespace-nowrap [&_td]:pe-5 [&_th]:whitespace-nowrap [&_th]:pe-5">
            <thead>
              <tr className="border-b border-clay text-earth-soft">
                <th className="py-2 text-start font-normal">الاسم</th>
                <th className="py-2 text-start font-normal">الإيميل</th>
                <th className="py-2 text-start font-normal">سجّل</th>
                <th className="py-2 text-start font-normal">آخر زيارة</th>
                <th className="py-2 text-start font-normal">قرأ</th>
                <th className="py-2 text-start font-normal">يدخل بـ</th>
              </tr>
            </thead>
            <tbody>
              {members.map((m, i) => (
                <tr key={i} className="border-b border-sand">
                  <td className="py-2 font-bold">{m.name}</td>
                  <td className="py-2">
                    <span dir="ltr">{m.email}</span>
                  </td>
                  <td className="py-2">{joinDate(m.joinedAt)}</td>
                  <td className="py-2">{seenLabel(m.lastSeenDay, today)}</td>
                  <td className="py-2">{m.pages ? pageCount(m.pages) : 'ولا صفحة'}</td>
                  <td className="py-2">{m.methods.map((x) => METHOD_LABEL[x]).join(' و') || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="mt-4 text-lg text-earth-soft">ما أحد سجّل للحين.</p>
      )}
    </section>
  );
}
