/** Site-wide facts shown to visitors. Change the contact address here only. */
export const SITE_NAME = 'كان يا ما كان';

/** The owner asked for his email as the public contact (2026-12-01). */
export const CONTACT_EMAIL = 'trtrtr1425@gmail.com';

/** «آخر تحديث» on the privacy policy and terms. */
export const POLICIES_UPDATED = '1 ديسمبر 2026';

export const mailto = (subject?: string) =>
  `mailto:${CONTACT_EMAIL}${subject ? `?subject=${encodeURIComponent(subject)}` : ''}`;
