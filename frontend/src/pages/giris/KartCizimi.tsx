/**
 * Giriş sayfasının çizimi: kâğıt uçağın etrafında dolandığı bir "ÜniRota kartı".
 * Renkler tema jetonlarından gelir, açık ve koyu temada çalışır.
 */
export function KartCizimi() {
  return (
    <svg className="kart" viewBox="0 0 420 360" role="presentation">
      {/* bulutlar */}
      <g className="kart-bulut" fill="var(--cloud)">
        <path d="M30 92c0-14 12-24 26-22 4-12 18-18 30-12 8-6 22-2 24 10 12 0 20 8 18 20H30z" />
        <path d="M300 300c0-10 9-17 19-15 3-9 13-13 22-9 6-4 16-1 18 7 9 0 14 6 13 14h-72z" />
      </g>
      {/* uçuş izi */}
      <path
        className="kart-iz"
        d="M40 270C90 330 180 330 210 286S250 150 330 120 400 70 392 40"
        fill="none"
        stroke="var(--blue)"
        strokeWidth="3"
        strokeDasharray="2 12"
        strokeLinecap="round"
        opacity=".55"
      />
      {/* kart */}
      <g className="kart-govde" transform="rotate(-6 210 190)">
        <rect x="88" y="104" width="250" height="166" rx="22" fill="var(--card)" stroke="var(--line)" strokeWidth="3" />
        <rect x="88" y="104" width="250" height="48" rx="22" fill="var(--blue)" />
        <rect x="88" y="130" width="250" height="22" fill="var(--blue)" />
        <circle cx="116" cy="128" r="12" fill="#fff" />
        <path d="M108 129l17-8-4.6 15-4-4.5z" fill="var(--blue)" />
        <text x="138" y="135" fontFamily="var(--fd)" fontWeight="700" fontSize="17" fill="var(--on-blue)">
          ÜniRota
        </text>
        {/* fotoğraf */}
        <rect x="108" y="170" width="70" height="80" rx="14" fill="var(--blue-soft)" />
        <circle cx="143" cy="198" r="15" fill="var(--skin)" />
        <path d="M128 192c0-12 8-18 16-18s16 6 15 18c-4-6-10-8-15-8s-12 2-16 8z" fill="var(--hair)" />
        <path d="M118 250c3-16 13-24 25-24s22 8 25 24z" fill="var(--hood)" />
        {/* satırlar */}
        <rect x="196" y="176" width="112" height="12" rx="6" fill="var(--bg-2)" />
        <rect x="196" y="198" width="84" height="12" rx="6" fill="var(--bg-2)" />
        <rect x="196" y="230" width="58" height="22" rx="11" fill="var(--yellow)" />
        <rect x="262" y="230" width="46" height="22" rx="11" fill="var(--coral-soft)" />
      </g>
      {/* anahtar deliği rozeti */}
      <g className="kart-rozet">
        <circle cx="340" cy="250" r="34" fill="var(--yellow)" />
        <circle cx="340" cy="243" r="9" fill="var(--navy)" />
        <path d="M335 248h10l3 17h-16z" fill="var(--navy)" />
      </g>
      {/* kâğıt uçak */}
      <g className="kart-ucak">
        <g transform="translate(330 112) rotate(-24)">
          <path d="M-30 -14L28 0L-30 14L-18 0Z" fill="var(--plane)" stroke="var(--line)" strokeWidth="1.5" />
          <path d="M-18 0L28 0L-23 9Z" fill="var(--plane-2)" />
        </g>
      </g>
      {/* yıldızlar */}
      <g fill="var(--yellow)">
        <path d="M70 180l4 9 9 4-9 4-4 9-4-9-9-4 9-4z" />
        <path d="M372 180l3 6 6 3-6 3-3 6-3-6-6-3 6-3z" />
      </g>
    </svg>
  );
}
