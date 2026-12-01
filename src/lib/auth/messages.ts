const LINK_EXPIRED = 'انتهت صلاحية الرابط أو استُخدم من قبل';
const FALLBACK = 'صار خطأ غير متوقع، جرّب مرة ثانية';

const MESSAGES: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: 'الإيميل أو كلمة المرور غير صحيحة',
  EMAIL_NOT_VERIFIED: 'أكّد إيميلك أولًا',
  // Windows differ per path (sign-in 1 min, password reset 10 min), so the copy names no time.
  TOO_MANY_REQUESTS: 'محاولات كثيرة، انتظر شوي وجرّب مرة ثانية',
  INVALID_TOKEN: LINK_EXPIRED,
  TOKEN_EXPIRED: LINK_EXPIRED,
  PASSWORD_TOO_SHORT: 'كلمة المرور لازم تكون 8 أحرف على الأقل',
  INVALID_PASSWORD: 'كلمة المرور لازم تكون 8 أحرف على الأقل',
  INVALID_EMAIL: 'اكتب إيميل صحيح',
  INVALID_NAME: 'الاسم فيه رموز غير مسموحة',
  BOT_DETECTED: 'تعذّر التحقق، حدّث الصفحة وجرّب مرة ثانية',
};

/** Maps a Better Auth error code to the Arabic copy shown to the user. */
export function authErrorMessage(code: string | undefined): string {
  return (code && MESSAGES[code]) || FALLBACK;
}

/** For errors returned by the auth client: rate limits come back as HTTP 429, sometimes without a code. */
export function errorMessageFor(error: { status?: number; code?: string } | null | undefined): string {
  if (error?.status === 429) return MESSAGES.TOO_MANY_REQUESTS;
  return authErrorMessage(error?.code);
}

const GOOGLE_UNVERIFIED = 'أكّد إيميلك أولًا، وبعدها تقدر تدخل بحساب Google';

/** Errors Better Auth appends as ?error=… when a Google sign-in comes back to /auth/sign-in. */
export function googleErrorMessage(code: string): string {
  if (code === 'access_denied') return 'ألغيت الدخول بحساب Google';
  if (isGoogleUnverified(code)) return GOOGLE_UNVERIFIED;
  return 'تعذّر الدخول بحساب Google، جرّب مرة ثانية';
}

/** An email account exists but was never confirmed, so Google can't be linked to it yet. */
export function isGoogleUnverified(code: string): boolean {
  return code === 'account not linked' || code === 'unable_to_link_account' || code === 'email_not_verified';
}
