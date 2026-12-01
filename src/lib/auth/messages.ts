const LINK_EXPIRED = 'انتهت صلاحية الرابط أو استُخدم من قبل';
const FALLBACK = 'صار خطأ غير متوقع، جرّب مرة ثانية';

const MESSAGES: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: 'الإيميل أو كلمة المرور غير صحيحة',
  EMAIL_NOT_VERIFIED: 'أكّد إيميلك أولًا',
  TOO_MANY_REQUESTS: 'محاولات كثيرة، جرّب بعد دقيقة',
  INVALID_TOKEN: LINK_EXPIRED,
  TOKEN_EXPIRED: LINK_EXPIRED,
  PASSWORD_TOO_SHORT: 'كلمة المرور لازم تكون 8 أحرف على الأقل',
  INVALID_PASSWORD: 'كلمة المرور لازم تكون 8 أحرف على الأقل',
  INVALID_EMAIL: 'اكتب إيميل صحيح',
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
