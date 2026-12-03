import { describe, expect, test } from 'vitest';
import { guestDestination, safeNext, signUpSchema, signInSchema, newPasswordSchema } from '@/lib/auth/input';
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
    // Browsers strip tab/CR/LF from URLs, so these would become //evil.com (review finding #1).
    ['/\t/evil.com', '/my'],
    ['/\n/evil.com', '/my'],
    ['/\r//evil.com', '/my'],
    // Dot segments collapse to a leading '//' after URL parsing (security audit run-1).
    ['/.//evil.example', '/my'],
    ['/%2e//evil.example', '/my'],
    ['/a/..//evil.example', '/my'],
    ['/..//evil.example', '/my'],
    ['/books/./kalila', '/books/kalila'],
    ['/my?tab=1#top', '/my?tab=1#top'],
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

  test('names cannot carry links or markup', () => {
    for (const name of ['زوروا https://evil.example', 'www.evil.example', '<b>علي</b>']) {
      const res = signUpSchema.safeParse({ name, email: 'ali@example.com', password: '12345678' });
      expect(res.error?.issues[0].message).toBe('الاسم فيه رموز غير مسموحة');
    }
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
    expect(errorMessageFor({ status: 429 })).toBe('محاولات كثيرة، انتظر شوي وجرّب مرة ثانية');
  });
  test('uses the code when present', () => {
    expect(errorMessageFor({ status: 401, code: 'INVALID_EMAIL_OR_PASSWORD' })).toBe('الإيميل أو كلمة المرور غير صحيحة');
  });
  test('maps BOT_DETECTED', () => {
    expect(errorMessageFor({ status: 403, code: 'BOT_DETECTED' })).toBe('تعذّر التحقق، حدّث الصفحة وجرّب مرة ثانية');
  });
});

describe('guestDestination («تابع كزائر»)', () => {
  test.each([
    [null, '/sections'],
    ['/books/kalila-wa-dimna', '/books/kalila-wa-dimna'],
    ['/sections/epics?page=2', '/sections/epics?page=2'],
    ['/my', '/sections'],
    ['/my/shelves', '/sections'],
    ['/admin', '/sections'],
    ['/auth/sign-up', '/sections'],
    ['https://evil.example.com', '/sections'],
    ['//evil.example.com', '/sections'],
    [String.raw`/\evil.example.com`, '/sections'], // a real backslash: browsers read /\ as //
  ])('%j → %s', (next, expected) => {
    expect(guestDestination(next)).toBe(expected);
  });
});
