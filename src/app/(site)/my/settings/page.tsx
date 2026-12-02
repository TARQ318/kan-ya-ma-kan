import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense, type ReactNode } from 'react';
import { DeleteAccount } from '@/components/account/DeleteAccount';
import { NameForm } from '@/components/account/NameForm';
import { SignOutButton } from '@/components/auth/SignOutButton';
import { Breadcrumbs } from '@/components/site/Breadcrumbs';
import { getAccountInfo, joinDate, type SignInMethod } from '@/lib/auth/account';
import { requireUser } from '@/lib/auth/session';
import { db } from '@/lib/db/client';

export const metadata = { title: 'الإعدادات · كان يا ما كان', robots: { index: false } };

const METHOD_LABEL: Record<SignInMethod, string> = { email: 'الإيميل', google: 'Google' };

export default function SettingsPage() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-8">
      <Breadcrumbs items={[{ href: '/my', label: 'مكتبتي' }, { label: 'الإعدادات' }]} />
      <h1 className="mt-3 text-4xl font-bold">الإعدادات</h1>
      <Suspense fallback={<SettingsSkeleton />}>
        <Settings />
      </Suspense>
    </main>
  );
}

async function Settings() {
  const user = await requireUser('/my/settings');
  const info = await getAccountInfo(db, user.id);
  if (!info) notFound();

  return (
    <div className="mt-8 flex flex-col gap-6">
      <Card id="info" title="معلوماتي">
        <div className="flex items-start gap-4">
          <span
            aria-hidden="true"
            className="flex size-14 shrink-0 items-center justify-center rounded-full bg-ochre text-2xl font-bold text-[#FFF6E6]"
          >
            {info.name.trim().charAt(0)}
          </span>
          <div className="min-w-0 flex-1">
            <NameForm name={info.name} />
          </div>
        </div>
        <dl className="mt-4 grid gap-x-6 gap-y-3 border-t border-sand pt-4 text-lg sm:grid-cols-[auto_1fr]">
          <dt className="text-earth-soft">الإيميل</dt>
          <dd className="text-right font-bold break-all" dir="ltr">
            {info.email}
          </dd>
          <dt className="text-earth-soft">عضو منذ</dt>
          <dd className="font-bold">{joinDate(info.createdAt)}</dd>
          <dt className="text-earth-soft">طريقة الدخول</dt>
          <dd className="flex flex-wrap gap-2">
            {info.methods.map((m) => (
              <span key={m} className="rounded-full bg-sand px-3 text-base font-bold">
                {METHOD_LABEL[m]}
              </span>
            ))}
          </dd>
        </dl>
      </Card>

      {info.hasPassword ? (
        <Card id="password" title="كلمة المرور">
          <p className="text-lg text-earth-soft">نرسل لك رابط على إيميلك، ومنه تختار كلمة مرور جديدة.</p>
          <Link
            href="/auth/forgot"
            className="mt-3 inline-block font-bold text-ochre-ink underline underline-offset-4 hover:text-earth"
          >
            غيّر كلمة المرور
          </Link>
        </Card>
      ) : null}

      <Card id="sign-out" title="تسجيل الخروج">
        <p className="mb-3 text-lg text-earth-soft">تطلع من حسابك على هذا الجهاز، ومكانك في الكتب محفوظ لين ترجع.</p>
        <SignOutButton />
      </Card>

      <Card id="delete" title="حذف الحساب" danger>
        <p className="mb-3 text-lg text-earth-soft">
          يحذف حسابك وكل قراءتك نهائيًا. {info.hasPassword ? 'بنطلب منك كلمة المرور للتأكيد.' : ''}
        </p>
        <DeleteAccount needsPassword={info.hasPassword} />
      </Card>
    </div>
  );
}

function Card({ id, title, danger, children }: { id: string; title: string; danger?: boolean; children: ReactNode }) {
  return (
    <section
      aria-labelledby={`${id}-title`}
      className={`rounded-2xl p-6 ${danger ? 'border-[1.5px] border-[#E2B4A6] bg-[#FBF0E8]' : 'bg-sand-light'}`}
    >
      <h2 id={`${id}-title`} className={`mb-4 text-2xl font-bold ${danger ? 'text-[#8E2B1E]' : ''}`}>
        {title}
      </h2>
      {children}
    </section>
  );
}

function SettingsSkeleton() {
  return (
    <div aria-hidden="true" className="mt-8 flex animate-pulse flex-col gap-6">
      <div className="h-64 rounded-2xl bg-sand-light" />
      <div className="h-32 rounded-2xl bg-sand-light" />
      <div className="h-32 rounded-2xl bg-sand-light" />
    </div>
  );
}
