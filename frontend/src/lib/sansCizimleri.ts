/*
 * Rahat / Sınırda / Zor kartlarının çizimleri. Ana sayfadaki CART ve PLANE ile aynı (Tasarım 4),
 * React sayfası da kullanabilsin diye buraya alındı. Yalnız sabit şekiller döner.
 */
const ucak = (x: number, y: number, s: number, r: number) =>
  `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><g><path d="M-26 -12L24 0L-26 12L-16 0Z" fill="#fff"/><path d="M-16 0L24 0L-20 8Z" fill="#D9D3F7"/></g></g>`;

const konfeti = (
  [
    [150, 40, 'var(--yellow)'],
    [296, 52, 'var(--coral)'],
    [300, 170, 'var(--blue)'],
    [150, 178, 'var(--yellow)'],
    [270, 24, 'var(--blue)'],
    [178, 150, 'var(--coral)'],
  ] as const
)
  .map(([x, y, c], k) => `<rect class="pop" style="--k:${k}" x="${x}" y="${y}" width="10" height="10" rx="2" fill="${c}" transform="rotate(${k * 27} ${x + 5} ${y + 5})"/>`)
  .join('');

export const SANS_CIZIMLERI = [
  `<svg viewBox="0 0 320 200" aria-hidden="true"><path d="M20 40C80 30 120 70 170 92" fill="none" stroke="var(--ink)" stroke-opacity=".3" stroke-width="3" stroke-dasharray="2 10" stroke-linecap="round"/><circle cx="226" cy="112" r="62" fill="#fff"/><circle cx="226" cy="112" r="45" fill="var(--green)"/><circle cx="226" cy="112" r="28" fill="#fff"/><circle cx="226" cy="112" r="11" fill="var(--green)"/>${konfeti}<g class="land">${ucak(214, 104, 1.25, 24)}</g></svg>`,
  `<svg viewBox="0 0 320 200" aria-hidden="true"><path d="M30 186H290" stroke="var(--ink)" stroke-opacity=".25" stroke-width="4" stroke-linecap="round"/><path d="M160 140L184 186H136Z" fill="var(--ink)"/><g class="see"><rect x="40" y="132" width="240" height="11" rx="5.5" fill="var(--yellow)" stroke="var(--ink)" stroke-width="3"/>${ucak(82, 118, 1.15, 0)}<rect x="222" y="112" width="44" height="12" rx="3" fill="var(--coral)"/><rect x="226" y="100" width="40" height="12" rx="3" fill="var(--blue)"/><rect x="220" y="88" width="42" height="12" rx="3" fill="var(--green)"/></g></svg>`,
  `<svg viewBox="0 0 320 200" aria-hidden="true"><path d="M40 196L170 50L300 196Z" fill="var(--coral)" opacity=".85"/><path d="M170 50L200 84L184 80L170 92L156 80L140 84Z" fill="#fff"/><path d="M170 50V18" stroke="var(--ink)" stroke-width="4" stroke-linecap="round"/><path class="flag" d="M171 18H204L196 27L204 36H171Z" fill="var(--yellow)"/><path d="M70 176C100 150 120 130 150 104" fill="none" stroke="var(--ink)" stroke-opacity=".35" stroke-width="3" stroke-dasharray="2 10" stroke-linecap="round"/><g class="climb">${ucak(78, 158, 1, -42)}</g></svg>`,
];

/** Grupların küçük işaretleri: tik, eşittir, ünlem. */
export const SANS_ISARETI = [
  '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  '<path d="M5.5 9h13M5.5 15h13"/>',
  '<path d="M12 4.5v9"/><path d="M12 18.6v.4"/>',
];
