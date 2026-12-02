'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { z } from 'zod';
import { Field } from '@/components/auth/Field';
import { PrimaryButton } from '@/components/auth/Buttons';
import { ErrorAlert, SuccessNotice } from '@/components/auth/Notices';
import { authClient, PENDING_EMAIL_KEY } from '@/lib/auth/client';
import { emailOnlySchema } from '@/lib/auth/input';
import { errorMessageFor } from '@/lib/auth/messages';

/** The pending email is kept in sessionStorage, never in the URL. */
export function CheckEmail() {
  const [email, setEmail] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [fieldError, setFieldError] = useState<string>();
  const [serverError, setServerError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    // Reading sessionStorage must wait for the browser; this runs once after hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setEmail(sessionStorage.getItem(PENDING_EMAIL_KEY));
    setReady(true);
  }, []);

  async function resend(target: string) {
    setPending(true);
    setServerError(null);
    const { error } = await authClient.sendVerificationEmail({ email: target, callbackURL: '/auth/verified?next=%2Fmy' });
    setPending(false);
    if (error) {
      setServerError(errorMessageFor(error));
      return;
    }
    sessionStorage.setItem(PENDING_EMAIL_KEY, target);
    setEmail(target);
    setNotice('أرسلنا رابط جديد على إيميلك');
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = emailOnlySchema.safeParse(Object.fromEntries(new FormData(event.currentTarget)));
    if (!parsed.success) {
      setFieldError(z.flattenError(parsed.error).fieldErrors.email?.[0]);
      return;
    }
    setFieldError(undefined);
    void resend(parsed.data.email);
  }

  if (!ready) return null;

  return (
    <>
      {notice ? <SuccessNotice message={notice} /> : null}
      {serverError ? <ErrorAlert message={serverError} /> : null}
      {email ? (
        <>
          <p className="mb-2 text-xl leading-relaxed">
            أرسلنا لك رابط التأكيد على <bdi dir="ltr">{email}</bdi>
          </p>
          <p className="mb-6 text-lg text-earth-soft">افتح الإيميل واضغط الرابط. صالح لمدة ساعة. ما وصلك؟ شيّك على مجلد الرسائل غير المرغوبة.</p>
          <button
            type="button"
            disabled={pending}
            onClick={() => resend(email)}
            className="cursor-pointer text-lg font-bold text-ochre-ink underline underline-offset-4 disabled:opacity-60"
          >
            أرسل الرابط مرة ثانية
          </button>
        </>
      ) : (
        <form onSubmit={onSubmit} noValidate>
          <p className="mb-4 text-lg text-earth-soft">اكتب إيميلك ونرسل لك رابط تأكيد جديد.</p>
          <Field id="email" label="الإيميل" type="email" dir="ltr" autoComplete="email" error={fieldError} />
          <PrimaryButton pending={pending}>أرسل رابط التأكيد</PrimaryButton>
        </form>
      )}
    </>
  );
}
