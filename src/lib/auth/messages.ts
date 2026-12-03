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

const DELETE_MESSAGES: Record<string, string> = {
  // On delete, INVALID_PASSWORD means a wrong password, not a short one.
  INVALID_PASSWORD: 'كلمة المرور غير صحيحة',
  PASSWORD_REQUIRED: 'اكتب كلمة المرور',
  // Accounts without a password (Google) need a session from the last day.
  SESSION_EXPIRED: 'لأمانك، سجّل خروجك وادخل من جديد، وبعدها احذف حسابك',
};

/** Errors from «احذف حسابي» in the settings page. */
export function deleteAccountErrorMessage(error: { status?: number; code?: string } | null | undefined): string {
  return (error?.code && DELETE_MESSAGES[error.code]) || errorMessageFor(error);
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
  return ['account not linked', 'account_not_linked', 'unable_to_link_account', 'email_not_verified'].includes(code);
}
