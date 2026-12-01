'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { z } from 'zod';
import { Field } from '@/components/auth/Field';
import { PrimaryButton } from '@/components/auth/Buttons';
import { ErrorAlert, LinkError } from '@/components/auth/Notices';
import { authClient } from '@/lib/auth/client';
import { newPasswordSchema } from '@/lib/auth/input';
import { errorMessageFor } from '@/lib/auth/messages';

const LINK_CODES = new Set(['INVALID_TOKEN', 'TOKEN_EXPIRED']);

export function ResetForm() {
  const router = useRouter();
  const params = useSearchParams();
  const token = params.get('token');
  const [linkBroken, setLinkBroken] = useState(Boolean(params.get('error')) || !token);
  const [errors, setErrors] = useState<{ password?: string; confirm?: string }>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  if (linkBroken) return <LinkError retryHref="/auth/forgot" />;

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = newPasswordSchema.safeParse(Object.fromEntries(new FormData(event.currentTarget)));
    if (!parsed.success) {
      const fields = z.flattenError(parsed.error).fieldErrors;
      setErrors({ password: fields.password?.[0], confirm: fields.confirm?.[0] });
      return;
    }
    setErrors({});
    setServerError(null);
    setPending(true);
    const { error } = await authClient.resetPassword({ newPassword: parsed.data.password, token: token! });
    setPending(false);
    if (error) {
      if (error.code && LINK_CODES.has(error.code)) setLinkBroken(true);
      else setServerError(errorMessageFor(error));
      return;
    }
    router.push('/auth/sign-in?reset=1');
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      {serverError ? <ErrorAlert message={serverError} /> : null}
      <Field id="password" label="كلمة المرور الجديدة" type="password" dir="ltr" autoComplete="new-password" error={errors.password} />
      <Field id="confirm" label="أعد كتابة كلمة المرور" type="password" dir="ltr" autoComplete="new-password" error={errors.confirm} />
      <PrimaryButton pending={pending}>احفظ كلمة المرور</PrimaryButton>
    </form>
  );
}
