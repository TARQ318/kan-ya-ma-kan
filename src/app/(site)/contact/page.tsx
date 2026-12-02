import type { Metadata } from 'next';
import { ProsePage } from '@/components/site/ProsePage';
import { CONTACT_EMAIL, mailto } from '@/lib/site';

export const metadata: Metadata = {
  title: 'تواصل معنا · كان يا ما كان',
  description: 'راسلنا لاقتراح كتاب، أو للتبليغ عن خطأ في نص، أو لأي سؤال عن مكتبة «كان يا ما كان».',
};

const REASONS = [
  { label: 'اقترح كتابًا', subject: 'اقتراح كتاب', hint: 'اكتب اسم الكتاب ومؤلفه، ورابط نسخة مفتوحة لو تعرف وحدة.' },
  { label: 'بلّغ عن خطأ في نص', subject: 'خطأ في نص', hint: 'اذكر اسم الكتاب ورقم الصفحة والخطأ.' },
  { label: 'سؤال أو ملاحظة', subject: 'سؤال عن كان يا ما كان', hint: 'عن حسابك، أو الموقع، أو أي شي ثاني.' },
];

export default function ContactPage() {
  return (
    <ProsePage title="تواصل معنا" crumb="تواصل معنا">
      <p>يسعدنا نسمع منك. راسلنا على:</p>
      <p className="text-2xl font-bold">
        <a href={mailto()} dir="ltr">
          {CONTACT_EMAIL}
        </a>
      </p>

      <ul className="!mt-8 grid gap-4 sm:grid-cols-3">
        {REASONS.map((r) => (
          <li key={r.subject} className="!ms-0 !list-none rounded-2xl border border-[#D9C29A] bg-sand-light p-5">
            <a href={mailto(r.subject)} className="text-xl font-bold">
              {r.label}
            </a>
            <p className="mt-1 text-base leading-relaxed text-earth-soft">{r.hint}</p>
          </li>
        ))}
      </ul>

      <p className="text-lg text-earth-soft">نحاول نرد خلال أسبوع. لطلبات حذف الحساب أو البيانات، اكتب «حذف حسابي» في عنوان الرسالة.</p>
    </ProsePage>
  );
}
