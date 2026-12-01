import { requireAdmin } from '@/lib/auth/session';

// Block on the server: the role check must finish before anything is sent, so non-admins get a real 404.
export const instant = false;

export const metadata ={ title: 'لوحة الأدمن · كان يا ما كان', robots: { index: false } };

export default async function AdminPage() {
  await requireAdmin('/admin');
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 p-8">
      <h1 className="text-4xl font-bold">لوحة الأدمن</h1>
    </main>
  );
}
