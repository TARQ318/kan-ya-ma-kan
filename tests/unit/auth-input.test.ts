import { describe, expect, test } from 'vitest';
import { safeNext, signUpSchema, signInSchema, newPasswordSchema } from '@/lib/auth/input';
import { errorMessageFor } from '@/lib/auth/messages';

describe('safeNext', () => {
  test.each([
    ['/my', '/my'],
    ['/admin?tab=books', '/admin?tab=books'],
    [null, '/my'],
    ['', '/my'],
    ['https://evil.example', '/my'],
    ['//evil.example', '/my'],
    ['/\\evil.example', '/my'],
    ['javascript:alert(1)', '/my'],
  ])('%s → %s', (input, expected) => {
    expect(safeNext(input)).toBe(expected);
  });
});

describe('form validation (Arabic messages)', () => {
  test('sign-up requires a 2–60 character name, an email and an 8+ character password', () => {
    const bad = signUpSchema.safeParse({ name: 'ع', email: 'not-an-email', password: '1234567' });
    expect(bad.success).toBe(false);
    const msgs = bad.error!.issues.map((i) => i.message);
    expect(msgs).toContain('الاسم لازم يكون من 2 إلى 60 حرف');
    expect(msgs).toContain('اكتب إيميل صحيح');
    expect(msgs).toContain('كلمة المرور لازم تكون 8 أحرف على الأقل');
    expect(signUpSchema.safeParse({ name: 'علي', email: 'ali@example.com', password: '12345678' }).success).toBe(true);
  });

  test('sign-in trims the email and requires a password', () => {
    const ok = signInSchema.parse({ email: '  Ali@Example.com ', password: 'x' });
    expect(ok.email).toBe('ali@example.com');
    expect(signInSchema.safeParse({ email: 'ali@example.com', password: '' }).error!.issues[0].message).toBe('اكتب كلمة المرور');
  });

  test('new password must match its confirmation', () => {
    const res = newPasswordSchema.safeParse({ password: '12345678', confirm: '12345679' });
    expect(res.error!.issues[0].message).toBe('كلمتا المرور غير متطابقتين');
  });
});

describe('errorMessageFor', () => {
  test('maps HTTP 429 to the rate-limit copy even without a code', () => {
    expect(errorMessageFor({ status: 429 })).toBe('محاولات كثيرة، جرّب بعد دقيقة');
  });
  test('uses the code when present', () => {
    expect(errorMessageFor({ status: 401, code: 'INVALID_EMAIL_OR_PASSWORD' })).toBe('الإيميل أو كلمة المرور غير صحيحة');
  });
  test('maps BOT_DETECTED', () => {
    expect(errorMessageFor({ status: 403, code: 'BOT_DETECTED' })).toBe('تعذّر التحقق، حدّث الصفحة وجرّب مرة ثانية');
  });
});
