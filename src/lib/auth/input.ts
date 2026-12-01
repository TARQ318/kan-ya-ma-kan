import { z } from 'zod';

const email = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email({ message: 'اكتب إيميل صحيح' }));

const password = z.string().min(8, { message: 'كلمة المرور لازم تكون 8 أحرف على الأقل' }).max(128);

export const signUpSchema = z.object({
  name: z.string().trim().min(2, { message: 'الاسم لازم يكون من 2 إلى 60 حرف' }).max(60, { message: 'الاسم لازم يكون من 2 إلى 60 حرف' }),
  email,
  password,
});

export const signInSchema = z.object({
  email,
  password: z.string().min(1, { message: 'اكتب كلمة المرور' }),
});

export const emailOnlySchema = z.object({ email });

export const newPasswordSchema = z
  .object({ password, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { message: 'كلمتا المرور غير متطابقتين', path: ['confirm'] });

/** Only same-site paths survive; anything else falls back to /my (no open redirects). */
export function safeNext(next: string | null | undefined): string {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return '/my';
  return next;
}
