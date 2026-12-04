import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { getAdminBook, listSectionChoices } from '@/lib/admin/books';
import { pageCount } from '@/lib/arabic/plural';
import { requireAdmin } from '@/lib/auth/session';
import { db } from '@/lib/db/client';
import { BookForm } from './BookForm';

export const instant = false;

export const metadata = { title: 'تعديل كتاب · لوحة الأدمن', robots: { index: false } };

export default function AdminBookPage({ params }: PageProps<'/admin/books/[slug]'>) {
  return (
    <Suspense fallback={<p className="text-lg text-earth-soft">نجيب الكتاب…</p>}>
      <Edit params={params} />
    </Suspense>
  );
}

async function Edit({ params }: Pick<PageProps<'/admin/books/[slug]'>, 'params'>) {
  const { slug } = await params;
  await requireAdmin(`/admin/books/${slug}`);
  const [book, sections] = await Promise.all([getAdminBook(db, slug), listSectionChoices(db)]);
  if (!book) notFound();
  return (
    <>
      <Link href="/admin/books" className="text-lg text-ochre-ink underline underline-offset-4">
        كل الكتب
      </Link>
      <h1 className="mt-3 text-4xl font-bold">{book.title}</h1>
      <p className="mt-1 text-lg text-earth-soft">{book.pageCount ? pageCount(book.pageCount) : 'ما فيه صفحات للحين'}</p>
      <BookForm book={book} sections={sections} />
    </>
  );
}
