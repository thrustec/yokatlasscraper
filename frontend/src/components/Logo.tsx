/** ÜniRota logosu: mavi daire içinde kâğıt uçak. */
export function Logo({ boyut = 34 }: { boyut?: number }) {
  return (
    <svg viewBox="0 0 48 48" width={boyut} height={boyut} aria-hidden="true">
      <circle cx="24" cy="24" r="24" fill="var(--blue)" />
      <path d="M11 25L37 13L30 36L24 29Z" fill="#fff" />
      <path d="M24 29L37 13L21 27Z" fill="#D9D3F7" />
    </svg>
  );
}
