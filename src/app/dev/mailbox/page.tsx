import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { devMailboxEnabled, readDevMailbox } from '@/lib/email/dev-mailbox';

export const metadata = { title: 'صندوق البريد التجريبي', robots: { index: false } };

const timeFmt = new Intl.DateTimeFormat('ar-SA', { timeZone: 'Asia/Riyadh', hour: 'numeric', minute: '2-digit', second: '2-digit' });

async function Inbox() {
  await connection();
  const mails = await readDevMailbox(process.env.EMAIL_FILE ?? '.dev/emails.jsonl');
  if (mails.length === 0) {
    return <p className="text-xl text-earth-soft">ما فيه إيميلات للحين. سجّل حساب جديد وارجع هنا.</p>;
  }
  return (
    <ul className="space-y-4">
      {mails.map((m) => (
        <li key={`${m.at}-${m.to}`} className="rounded-xl border border-[#D9C29A] bg-sand-light p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-xl font-bold">{m.subject}</h2>
            <time className="text-base text-earth-soft">{timeFmt.format(m.at)}</time>
          </div>
          <p className="mt-1 text-lg">
            إلى: <bdi dir="ltr">{m.to}</bdi>
          </p>
          {m.link ? (
            <a href={m.link} className="mt-3 inline-block rounded-lg bg-ochre px-4 py-2 text-lg font-bold text-[#FFF6E6] hover:bg-[#7E4625]">
              افتح الرابط اللي في الإيميل
            </a>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

/** Development-only: shows the emails the site "sent", so sign-up and reset can be tried without a real mail service. */
export default function DevMailboxPage() {
  if (!devMailboxEnabled(process.env)) notFound();
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 p-8">
      <h1 className="text-4xl font-bold">صندوق البريد التجريبي</h1>
      <p className="mb-6 mt-2 text-lg text-earth-soft">
        يظهر على جهازك بس وقت التطوير. الإيميلات اللي يرسلها الموقع توصل هنا بدل إيميلك الحقيقي. حدّث الصفحة بعد كل خطوة.
      </p>
      <Suspense fallback={<p className="text-lg">جاري التحميل…</p>}>
        <Inbox />
      </Suspense>
    </main>
  );
}
