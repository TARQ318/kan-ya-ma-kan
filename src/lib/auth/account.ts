import { eq } from 'drizzle-orm';
import type { Db } from '@/lib/db/client';
import * as schema from '@/lib/db/schema';

export type SignInMethod = 'email' | 'google';

export type AccountInfo = {
  name: string;
  email: string;
  createdAt: Date;
  /** How this person signs in, email first. */
  methods: SignInMethod[];
  /** Email accounts confirm deletion with their password; Google-only accounts can't. */
  hasPassword: boolean;
};

/** What «الإعدادات» shows about the signed-in user. */
export async function getAccountInfo(db: Db, userId: string): Promise<AccountInfo | null> {
  const [u] = await db
    .select({ name: schema.user.name, email: schema.user.email, createdAt: schema.user.createdAt })
    .from(schema.user)
    .where(eq(schema.user.id, userId));
  if (!u) return null;
  const providers = new Set(
    (await db.select({ providerId: schema.account.providerId }).from(schema.account).where(eq(schema.account.userId, userId))).map(
      (a) => a.providerId,
    ),
  );
  const methods: SignInMethod[] = [];
  if (providers.has('credential')) methods.push('email');
  if (providers.has('google')) methods.push('google');
  return { ...u, methods, hasPassword: providers.has('credential') };
}

const JOIN_DATE = new Intl.DateTimeFormat('ar-SA-u-ca-gregory-nu-latn', {
  timeZone: 'Asia/Riyadh',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

/** «2 ديسمبر 2026»: Gregorian, Western digits like the rest of the site, on the Riyadh day. */
export const joinDate = (date: Date) => JOIN_DATE.format(date);
