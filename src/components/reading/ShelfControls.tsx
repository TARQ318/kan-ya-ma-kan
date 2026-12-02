import Link from 'next/link';
import { getSession } from '@/lib/auth/session';
import { db } from '@/lib/db/client';
import { bookShelves } from '@/lib/reading/library';
import { ShelfButtons } from './ShelfButtons';

/**
 * «أريد قراءته» and «المفضلة» on the book page. Rendered in its own <Suspense> so the book
 * page stays static; guests get an invitation to sign up instead.
 */
export async function ShelfControls({ slug }: { slug: string }) {
  const session = await getSession();
  if (!session) {
    return (
      <Link
        href={`/auth/sign-up?next=${encodeURIComponent(`/books/${slug}`)}`}
        className="text-lg text-ochre-ink underline underline-offset-4 hover:no-underline"
      >
        سجّل عشان تحفظ الكتاب في رفوفك
      </Link>
    );
  }
  return <ShelfButtons slug={slug} initial={await bookShelves(db, session.user.id, slug)} />;
}
