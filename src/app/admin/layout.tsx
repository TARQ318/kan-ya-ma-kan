import Link from 'next/link';

const link = 'rounded-full px-4 py-1 text-lg font-bold text-earth-soft hover:bg-sand hover:text-ochre-ink';

/** Every admin page checks the role itself (requireAdmin) and in the proxy; this is only the frame. */
export default function AdminLayout({ children }: LayoutProps<'/admin'>) {
  return (
    <>
      <header className="border-b border-clay bg-sand-light">
        <nav aria-label="الأدمن" className="mx-auto flex max-w-5xl flex-wrap items-center gap-2 px-4 py-3 sm:px-8">
          <Link href="/admin" className={link}>
            الأرقام
          </Link>
          <Link href="/admin/books" className={link}>
            الكتب
          </Link>
          <Link href="/" className={`${link} ms-auto`}>
            للموقع
          </Link>
        </nav>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-8">{children}</main>
    </>
  );
}
