import { expect, test } from 'vitest';
import { authErrorMessage, deleteAccountErrorMessage, googleErrorMessage } from '@/lib/auth/messages';

test.each([
  ['INVALID_EMAIL_OR_PASSWORD', 'الإيميل أو كلمة المرور غير صحيحة'],
  ['EMAIL_NOT_VERIFIED', 'أكّد إيميلك أولًا'],
  ['TOO_MANY_REQUESTS', 'محاولات كثيرة، انتظر شوي وجرّب مرة ثانية'],
  ['INVALID_TOKEN', 'انتهت صلاحية الرابط أو استُخدم من قبل'],
  ['TOKEN_EXPIRED', 'انتهت صلاحية الرابط أو استُخدم من قبل'],
  ['PASSWORD_TOO_SHORT', 'كلمة المرور لازم تكون 8 أحرف على الأقل'],
  ['INVALID_EMAIL', 'اكتب إيميل صحيح'],
])('%s → Arabic copy', (code, copy) => {
  expect(authErrorMessage(code)).toBe(copy);
});

test('unknown codes get a safe generic message', () => {
  expect(authErrorMessage('SOMETHING_NEW')).toBe('صار خطأ غير متوقع، جرّب مرة ثانية');
  expect(authErrorMessage(undefined)).toBe('صار خطأ غير متوقع، جرّب مرة ثانية');
});

test.each([
  ['access_denied', 'ألغيت الدخول بحساب Google'],
  ['account not linked', 'أكّد إيميلك أولًا، وبعدها تقدر تدخل بحساب Google'],
  ['unable_to_link_account', 'أكّد إيميلك أولًا، وبعدها تقدر تدخل بحساب Google'],
  ['account_not_linked', 'أكّد إيميلك أولًا، وبعدها تقدر تدخل بحساب Google'],
  ['state_mismatch', 'تعذّر الدخول بحساب Google، جرّب مرة ثانية'],
])('Google error %s → Arabic copy', (code, copy) => {
  expect(googleErrorMessage(code)).toBe(copy);
});

test.each([
  [{ code: 'INVALID_PASSWORD' }, 'كلمة المرور غير صحيحة'],
  [{ code: 'PASSWORD_REQUIRED' }, 'اكتب كلمة المرور'],
  [{ code: 'SESSION_EXPIRED' }, 'لأمانك، سجّل خروجك وادخل من جديد، وبعدها احذف حسابك'],
  [{ status: 429 }, 'محاولات كثيرة، انتظر شوي وجرّب مرة ثانية'],
  [null, 'صار خطأ غير متوقع، جرّب مرة ثانية'],
])('deleting an account: %o → Arabic copy', (error, copy) => {
  expect(deleteAccountErrorMessage(error)).toBe(copy);
});
