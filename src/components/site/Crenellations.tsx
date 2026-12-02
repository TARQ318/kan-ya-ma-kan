/** The Najdi triangle band from the approved design (clay triangles on sand). Decorative. */
export function Crenellations({ className = '' }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`h-4 bg-clay ${className}`}
      style={{
        background:
          'linear-gradient(135deg, transparent 50%, var(--color-sand) 50%) 0 0 / 22px 22px, linear-gradient(225deg, transparent 50%, var(--color-sand) 50%) 0 0 / 22px 22px, var(--color-clay)',
      }}
    />
  );
}
