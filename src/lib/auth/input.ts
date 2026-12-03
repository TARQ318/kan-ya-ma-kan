import { z } from 'zod';

const email = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email({ message: 'اكتب إيميل صحيح' }));

const password = z.string().min(8, { message: 'كلمة المرور لازم تكون 8 أحرف على الأقل' }).max(128);

/** Names appear in emails we send, so they may not carry links or markup. Shared by the form and the server. */
export const nameSchema = z
  .string()
  .trim()
  .min(2, { message: 'الاسم لازم يكون من 2 إلى 60 حرف' })
  .max(60, { message: 'الاسم لازم يكون من 2 إلى 60 حرف' })
  .refine((v) => !/:\/\/|www\.|[<>]/i.test(v), { message: 'الاسم فيه رموز غير مسموحة' });

export const signUpSchema = z.object({ name: nameSchema, email, password });

export const signInSchema = z.object({
  email,
  password: z.string().min(1, { message: 'اكتب كلمة المرور' }),
});

export const emailOnlySchema = z.object({ email });

export const newPasswordSchema = z
  .object({ password, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { message: 'كلمتا المرور غير متطابقتين', path: ['confirm'] });

const UNSAFE_CHARS = /[\u0000-\u001f\u007f\\]/; // control chars (browsers drop tab/CR/LF) and backslashes
const ORIGIN = 'http://same-site.invalid';

/** Only same-site paths survive; anything else falls back to /my (no open redirects). */
const ACCOUNT_ONLY = /^\/(my|admin|auth)(\/|\?|#|$)/;

/**
 * Where «تابع كزائر» goes: back to a safe `next` the visitor can open without an account
 * (e.g. the book they were reading), otherwise the sections.
 */
export function guestDestination(next: string | null | undefined): string {
  if (!next) return '/sections';
  const target = safeNext(next);
  return target === '/my' || ACCOUNT_ONLY.test(target) ? '/sections' : target;
}

export function safeNext(next: string | null | undefined): string {
  if (!next || !next.startsWith('/') || UNSAFE_CHARS.test(next)) return '/my';
  const url = new URL(next, ORIGIN);
  if (url.origin !== ORIGIN) return '/my';
  // Parsing removes dot segments, so '/.//evil.example' becomes '//evil.example' — a
  // protocol-relative URL to another host. Check the result, not only the input.
  const path = url.pathname + url.search + url.hash;
  return path.startsWith('//') ? '/my' : path;
}
