'use client';

import { useState, type FormEvent } from 'react';
import { z } from 'zod';
import { Field } from '@/components/auth/Field';
import { PrimaryButton } from '@/components/auth/Buttons';
import { ErrorAlert, SuccessNotice } from '@/components/auth/Notices';
import { authClient } from '@/lib/auth/client';
import { emailOnlySchema } from '@/lib/auth/input';
import { errorMessageFor } from '@/lib/auth/messages';

export function ForgotForm() {
  const [fieldError, setFieldError] = useState<string>();
  const [serverError, setServerError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = emailOnlySchema.safeParse(Object.fromEntries(new FormData(event.currentTarget)));
    if (!parsed.success) {
      setFieldError(z.flattenError(parsed.error).fieldErrors.email?.[0]);
      return;
    }
    setFieldError(undefined);
    setServerError(null);
    setPending(true);
    const { error } = await authClient.requestPasswordReset({ email: parsed.data.email, redirectTo: '/auth/reset' });
    setPending(false);
    if (error) {
      setServerError(errorMessageFor(error));
      return;
    }
    setSent(true);
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      {/* The same message whether or not the address has an account. */}
      {sent ? <SuccessNotice message="إذا كان الإيميل مسجّل عندنا، أرسلنا لك رابط الاستعادة" /> : null}
      {serverError ? <ErrorAlert message={serverError} /> : null}
      <p className="mb-4 text-lg text-earth-soft">اكتب إيميلك ونرسل لك رابط تختار منه كلمة مرور جديدة.</p>
      <Field id="email" label="الإيميل" type="email" dir="ltr" autoComplete="email" error={fieldError} />
      <PrimaryButton pending={pending}>أرسل رابط الاستعادة</PrimaryButton>
    </form>
  );
}
