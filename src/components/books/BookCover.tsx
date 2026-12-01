import { ornamentFor, wrapTitle, type Ornament } from './cover-layout';

const INK = '#F4E9D2'; // sand-light, for ornaments on the coloured board
const PLAQUE_TEXT = '#3B2A1C'; // earth: ≥ 12:1 on the plaque, whatever the board colour

type Props = {
  slug: string;
  title: string;
  author: string;
  /** The section colour. */
  color: string;
  ornament?: Ornament;
  className?: string;
};

/**
 * A generated cover (spec §7): the section colour, a geometric ornament chosen from the
 * slug, and the title on a light plaque like the «دار الحكايات» sign in the intro.
 */
export function BookCover({ slug, title, author, color, ornament = ornamentFor(slug), className = '' }: Props) {
  const lines = wrapTitle(title);
  const lineHeight = 26;
  const firstBaseline = 206 - (lines.length * lineHeight) / 2 + 19;

  return (
    <svg
      viewBox="0 0 200 300"
      role="img"
      aria-label={`غلاف كتاب ${title}`}
      className={`block h-auto w-full rounded-md shadow-[0_6px_16px_rgba(59,42,28,.25)] ${className}`}
    >
      <rect width="200" height="300" rx="6" fill={color} />
      {/* Najdi crenellations along the top */}
      <path
        d={`M0 12 ${Array.from({ length: 10 }, (_, i) => `L${i * 20 + 10} 0 L${i * 20 + 20} 12`).join(' ')} L200 0 L0 0Z`}
        fill={INK}
        opacity=".25"
      />
      <rect x="9" y="18" width="182" height="273" rx="3" fill="none" stroke={INK} strokeOpacity=".4" strokeWidth="1.5" />
      <g transform="translate(100 92)" fill="none" stroke={INK} strokeWidth="2" opacity=".75">
        <OrnamentShape kind={ornament} />
      </g>
      {/* spine on the right: Arabic books open from the right */}
      <rect x="186" y="0" width="14" height="300" fill="#000" opacity=".12" />

      <rect x="20" y="164" width="160" height="112" rx="6" fill={INK} />
      <rect x="25" y="169" width="150" height="102" rx="4" fill="none" stroke={color} strokeWidth="1.2" opacity=".6" />
      <g fill={PLAQUE_TEXT} textAnchor="middle" direction="rtl">
        {lines.map((line, i) => (
          <text key={i} x="100" y={firstBaseline + i * lineHeight} fontSize="21" fontWeight="700">
            {line}
          </text>
        ))}
        <text x="100" y="262" fontSize="14" opacity=".85">
          {author}
        </text>
      </g>
    </svg>
  );
}

function OrnamentShape({ kind }: { kind: Ornament }) {
  switch (kind) {
    case 'star':
      // Eight-pointed star: two squares, one turned 45°.
      return (
        <>
          <rect x="-38" y="-38" width="76" height="76" />
          <rect x="-38" y="-38" width="76" height="76" transform="rotate(45)" />
          <circle r="20" />
          <circle r="6" fill={INK} />
        </>
      );
    case 'arch':
      return (
        <>
          <path d="M-40 50 L-40 -5 Q-40 -42 0 -55 Q40 -42 40 -5 L40 50" />
          <path d="M-26 50 L-26 0 Q-26 -28 0 -38 Q26 -28 26 0 L26 50" />
          <path d="M-52 50 L52 50" />
          <path d="M-8 -64 L0 -76 L8 -64Z" fill={INK} />
        </>
      );
    case 'lattice':
      return (
        <>
          {[-2, -1, 0, 1, 2].map((i) => (
            <path key={`a${i}`} d={`M${i * 22 - 44} -44 L${i * 22 + 44} 44`} />
          ))}
          {[-2, -1, 0, 1, 2].map((i) => (
            <path key={`b${i}`} d={`M${i * 22 + 44} -44 L${i * 22 - 44} 44`} />
          ))}
          <rect x="-46" y="-46" width="92" height="92" transform="rotate(45)" strokeWidth="2.5" />
        </>
      );
    case 'rosette':
      return (
        <>
          <circle r="48" />
          <circle r="34" />
          {Array.from({ length: 8 }, (_, i) => (
            <ellipse key={i} rx="9" ry="22" cy="-20" transform={`rotate(${i * 45})`} />
          ))}
          <circle r="7" fill={INK} />
        </>
      );
  }
}
