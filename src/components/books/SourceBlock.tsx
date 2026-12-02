type Source = {
  sourceName: string | null;
  sourceUrl: string | null;
  license: string | null;
  attributionText: string | null;
};

const TONES = {
  // On the site's sand background.
  site: { box: 'border-[#D9C29A]', muted: 'text-earth-soft', link: 'text-ochre-ink' },
  // Inside the reader, following its day/night variables.
  reader: { box: 'rd-line', muted: 'rd-muted', link: 'rd-accent' },
};

/** Spec §5: every book shows its source, link and licence (book page and end of reader). */
export function SourceBlock({ book, tone = 'site', className = 'mt-8' }: { book: Source; tone?: keyof typeof TONES; className?: string }) {
  const t = TONES[tone];
  return (
    <section aria-labelledby="source" className={`rounded-2xl border p-5 ${t.box} ${className}`}>
      <h2 id="source" className="text-xl font-bold">
        المصدر والرخصة
      </h2>
      {!book.sourceUrl ? (
        <p className={`mt-2 text-lg leading-relaxed ${t.muted}`}>
          قريبًا. نضيف النص الكامل من مصدر مفتوح، ونذكر هنا المصدر ورابطه ورخصته.
        </p>
      ) : (
        <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-lg">
          <dt className={t.muted}>المصدر</dt>
          <dd>
            <a href={book.sourceUrl} rel="noopener noreferrer" target="_blank" className={`underline underline-offset-4 ${t.link}`}>
              {book.sourceName ?? book.sourceUrl}
            </a>
          </dd>
          {book.license && (
            <>
              <dt className={t.muted}>الرخصة</dt>
              <dd>{book.license}</dd>
            </>
          )}
          {book.attributionText && (
            <>
              <dt className={t.muted}>النسبة</dt>
              <dd>{book.attributionText}</dd>
            </>
          )}
        </dl>
      )}
    </section>
  );
}
