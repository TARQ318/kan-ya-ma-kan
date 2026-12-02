'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { z } from 'zod';
import { Field } from '@/components/auth/Field';
import { GoogleButton, OrDivider, PrimaryButton } from '@/components/auth/Buttons';
import { ErrorAlert, SuccessNotice } from '@/components/auth/Notices';
import { authClient } from '@/lib/auth/client';
import { safeNext, signInSchema } from '@/lib/auth/input';
import { errorMessageFor, googleErrorMessage, isGoogleUnverified } from '@/lib/auth/messages';

export function SignInForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get('next'));
  const googleError = params.get('error');
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [serverError, setServerError] = useState<string | null>(googleError ? googleErrorMessage(googleError) : null);
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(
    params.get('reset') === '1' ? 'تم تغيير كلمة المرور، سجّل دخولك بالكلمة الجديدة' : null,
  );
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = signInSchema.safeParse(Object.fromEntries(new FormData(event.currentTarget)));
    if (!parsed.success) {
      const fields = z.flattenError(parsed.error).fieldErrors;
      setErrors({ email: fields.email?.[0], password: fields.password?.[0] });
      return;
    }
    setErrors({});
    setServerError(null);
    setNotice(null);
    setPending(true);
    const { error } = await authClient.signIn.email(parsed.data);
    setPending(false);
    if (error) {
      setServerError(errorMessageFor(error));
      setUnverifiedEmail(error.code === 'EMAIL_NOT_VERIFIED' ? parsed.data.email : null);
      return;
    }
    router.push(next);
    router.refresh();
  }

  async function resendVerification() {
    if (!unverifiedEmail) return;
    const { error } = await authClient.sendVerificationEmail({
      email: unverifiedEmail,
      callbackURL: `/auth/verified?next=${encodeURIComponent(next)}`,
    });
    if (error) {
      setServerError(errorMessageFor(error));
      return;
    }
    setServerError(null);
    setUnverifiedEmail(null);
    setNotice('أرسلنا رابط جديد على إيميلك');
  }

  return (
    <>
      <GoogleButton next={next} />
      <OrDivider />
      <form onSubmit={onSubmit} noValidate>
        {notice ? <SuccessNotice message={notice} /> : null}
        {serverError ? <ErrorAlert message={serverError} /> : null}
        {googleError && isGoogleUnverified(googleError) && serverError === googleErrorMessage(googleError) ? (
          <Link href="/auth/check-email" className="mb-4 inline-block text-lg font-bold text-ochre-ink underline underline-offset-4">
            أرسل رابط التأكيد
          </Link>
        ) : null}
        {unverifiedEmail ? (
          <button
            type="button"
            onClick={resendVerification}
            className="mb-4 cursor-pointer text-lg font-bold text-ochre-ink underline underline-offset-4"
          >
            أرسل رابط التأكيد مرة ثانية
          </button>
        ) : null}
        <Field id="email" label="الإيميل" type="email" dir="ltr" autoComplete="email" error={errors.email} />
        <Field id="password" label="كلمة المرور" type="password" dir="ltr" autoComplete="current-password" error={errors.password} />
        <PrimaryButton pending={pending}>سجّل دخولك</PrimaryButton>
      </form>
      <p className="mt-4 text-center">
        <Link href="/auth/forgot" className="text-lg text-ochre-ink underline underline-offset-4">
          نسيت كلمة المرور؟
        </Link>
      </p>
    </>
  );
}
