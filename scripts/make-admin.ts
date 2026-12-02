import { eq } from 'drizzle-orm';
import type { Db } from '@/lib/db/client';
import { user } from '@/lib/db/schema';

/** Gives an existing user the admin role. Returns false when no user has that email. */
export async function makeAdmin(db: Db, email: string): Promise<boolean> {
  const rows = await db
    .update(user)
    .set({ role: 'admin' })
    .where(eq(user.email, email.trim().toLowerCase()))
    .returning({ id: user.id });
  return rows.length > 0;
}

// CLI: npx tsx --env-file=.env.local scripts/make-admin.ts someone@example.com
// No top-level await: tsx runs this file as CommonJS (package.json has no "type": "module").
if (process.argv[1]?.replace(/\\/g, '/').endsWith('scripts/make-admin.ts')) {
  const email = process.argv[2];
  if (!email) {
    console.error('الاستخدام: npx tsx --env-file=.env.local scripts/make-admin.ts <email>');
    process.exit(1);
  }
  void (async () => {
    const { db } = await import('@/lib/db/client');
    const ok = await makeAdmin(db, email);
    console.log(ok ? `تمت الترقية: ${email}` : 'لا يوجد مستخدم بهذا الإيميل');
    process.exit(ok ? 0 : 1);
  })().catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  });
}
