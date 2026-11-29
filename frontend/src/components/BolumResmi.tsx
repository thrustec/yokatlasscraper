import { BOLUM_SVG, GRUP } from '../lib/bolumler';

/** Bölüm grubunun renkli dairesi ve çizgi resmi (ana sayfadaki "Ne okumak istersin?" düğmeleriyle aynı). */
export function BolumResmi({ grup, boyut }: { grup: string; boyut?: number }) {
  const g = GRUP.get(grup) ?? GRUP.get('dig')!;
  return (
    <span
      className="bl-daire"
      aria-hidden="true"
      style={{ background: `var(${g.c})`, ...(boyut ? { width: boyut, height: boyut } : null) }}
      dangerouslySetInnerHTML={{ __html: `<svg viewBox="0 0 48 48">${BOLUM_SVG[g.k] ?? BOLUM_SVG.dig}</svg>` }}
    />
  );
}
