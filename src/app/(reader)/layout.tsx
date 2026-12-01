import '@/components/reader/reader.css';

/** The reader has no site header or footer: just the book (owner requirement). */
export default function ReaderLayout({ children }: LayoutProps<'/'>) {
  return <div className="rd-root flex min-h-dvh flex-col">{children}</div>;
}
