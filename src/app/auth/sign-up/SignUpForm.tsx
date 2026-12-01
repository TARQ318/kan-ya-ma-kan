'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { z } from 'zod';
import { Field } from '@/components/auth/Field';
import { GoogleButton, OrDivider, PrimaryButton } from '@/components/auth/Buttons';
import { ErrorAlert } from '@/components/auth/Notices';
import { authClient, PENDING_EMAIL_KEY } from '@/lib/auth/client';
import { safeNext, signUpSchema } from '@/lib/auth/input';
import { errorMessageFor } from '@/lib/auth/messages';

type Errors = Partial<Record<'name' | 'email' | 'password', string>>;

export function SignUpForm() {
  const router = useRouter();
  const next = safeNext(useSearchParams().get('next'));
  const [errors, setErrors] = useState<Errors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const parsed = signUpSchema.safeParse(Object.fromEntries(form));
    if (!parsed.success) {
      const fields = z.flattenError(parsed.error).fieldErrors;
      setErrors({ name: fields.name?.[0], email: fields.email?.[0], password: fields.password?.[0] });
      return;
    }
    setErrors({});
    setServerError(null);
    setPending(true);
    const { error } = await authClient.signUp.email({
      ...parsed.data,
      callbackURL: `/auth/verified?next=${encodeURIComponent(next)}`,
    });
    setPending(false);
    if (error) {
      setServerError(errorMessageFor(error));
      return;
    }
    // Same screen whether or not the address already had an account (no account enumeration).
    sessionStorage.setItem(PENDING_EMAIL_KEY, parsed.data.email);
    router.push('/auth/check-email');
  }

  return (
    <>
      <GoogleButton next={next} />
      <OrDivider />
      <form onSubmit={onSubmit} noValidate>
        {serverError ? <ErrorAlert message={serverError} /> : null}
        <Field id="name" label="الاسم" autoComplete="name" error={errors.name} />
        <Field id="email" label="الإيميل" type="email" dir="ltr" autoComplete="email" error={errors.email} />
        <Field id="password" label="كلمة المرور" type="password" dir="ltr" autoComplete="new-password" error={errors.password} />
        <PrimaryButton pending={pending}>أنشئ حسابك</PrimaryButton>
      </form>
    </>
  );
}
