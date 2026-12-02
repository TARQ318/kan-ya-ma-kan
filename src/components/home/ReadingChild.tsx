import './reading-child.css';

/** A faceless child on a rug, turning a page every 5 s (spec §7). Decorative only. */
export function ReadingChild({ className = '' }: { className?: string }) {
  return (
    <div className={`reader ${className}`} aria-hidden="true">
      <svg viewBox="0 0 230 200">
        {/* rug */}
        <ellipse cx="115" cy="190" rx="105" ry="10" fill="#C4955F" />
        <path d="M20 190 Q115 172 210 190" fill="none" stroke="#96552E" strokeWidth="2" strokeDasharray="6 5" />
        {/* cushion */}
        <ellipse cx="115" cy="178" rx="62" ry="13" fill="#A87A48" />
        {/* crossed legs */}
        <path d="M52 176 Q62 150 115 150 Q168 150 178 176 Q148 186 115 184 Q82 186 52 176Z" fill="#5C4128" />
        <path d="M70 172 Q115 160 160 172" fill="none" stroke="#3B2A1C" strokeWidth="2" opacity=".5" />
        {/* body (thobe) */}
        <path d="M88 156 Q84 108 115 98 Q146 108 142 156Z" fill="#7A5A3A" />
        {/* head with cap, tilted toward the book */}
        <g className="reader-head">
          <circle cx="115" cy="76" r="22" fill="#5C4128" />
          <path d="M93 72 Q94 50 115 50 Q136 50 137 72 Q126 64 115 64 Q104 64 93 72Z" fill="#E9D8B6" />
          <path d="M93 72 Q104 64 115 64 Q126 64 137 72" fill="none" stroke="#C4955F" strokeWidth="2" />
        </g>
        {/* arms */}
        <path d="M96 116 Q84 134 86 146 L96 146 Q96 134 104 122Z" fill="#7A5A3A" />
        <path d="M134 116 Q146 134 144 146 L134 146 Q134 134 126 122Z" fill="#7A5A3A" />
        {/* open book (Arabic: pages turn from left to right) */}
        <path d="M115 132 Q98 124 78 128 L80 156 Q98 152 115 160Z" fill="#F4E9D2" stroke="#A87A48" strokeWidth="1.2" />
        <path d="M115 132 Q132 124 152 128 L150 156 Q132 152 115 160Z" fill="#FBF4E4" stroke="#A87A48" strokeWidth="1.2" />
        <g stroke="#B79B74" strokeWidth="1.2">
          <path d="M86 136 L108 138 M86 142 L108 144 M86 148 L104 150" />
          <path d="M122 138 L144 136 M122 144 L144 142 M126 150 L144 148" />
        </g>
        <path d="M115 132 L115 160" stroke="#96552E" strokeWidth="2" />
        {/* the page being turned */}
        <g className="reader-flip">
          <path d="M115 132 Q98 124 78 128 L80 156 Q98 152 115 160Z" fill="#EFE0C2" stroke="#A87A48" strokeWidth="1.2" />
          <path d="M88 137 L108 139 M88 143 L108 145" stroke="#C2A67D" strokeWidth="1.2" />
        </g>
        {/* hands */}
        <circle className="reader-hand" cx="82" cy="150" r="6" fill="#5C4128" />
        <circle cx="148" cy="150" r="6" fill="#5C4128" />
      </svg>
    </div>
  );
}
