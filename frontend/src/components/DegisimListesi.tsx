import { Link } from 'react-router';
import type { ProgramOzet } from '../data/tipler';
import { sayi, t, isim } from '../i18n';

export interface DegisimSatiri {
  p: ProgramOzet;
  /** (son - ilk) / ilk. Eksi = taban sıra küçüldü = talep arttı. */
  oran: number;
  a?: number;
  b?: number;
}

/** Taban sıra değişimine göre programlar: ilk yıl → son yıl ve yüzde rozeti. */
export function DegisimListesi({ satirlar, okulGoster = false }: { satirlar: DegisimSatiri[]; okulGoster?: boolean }) {
  if (!satirlar.length) return <p className="liste-bos">{t('Yok.')}</p>;
  return (
    <ul className="liste">
      {satirlar.map(({ p, oran, a, b }) => (
        <li key={p.id}>
          <Link to={`/program/${p.id}`}>
            <span>
              <b>{isim(p.ad)}</b>
              {okulGoster && (
                <small>
                  {p.universiteKisa} · {p.ilAd}
                </small>
              )}
              <small className="num">
                {sayi(a ?? 0)} → {sayi(b ?? 0)}
              </small>
            </span>
            <DegisimRozeti oran={oran} />
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Bir programın dört yıllık değişim satırı. */
export function degisimSatiri(p: ProgramOzet, yillar: { tabanSira: number | null }[] | undefined): DegisimSatiri {
  // İlk ve son yıl: sırası olan yıllar arasından
  const dolu = (yillar ?? []).filter((y) => y.tabanSira !== null && y.tabanSira > 0);
  const a = dolu[0]?.tabanSira ?? undefined;
  const b = dolu.length > 1 ? (dolu[dolu.length - 1].tabanSira ?? undefined) : undefined;
  return { p, a, b, oran: a && b ? (b - a) / a : 0 };
}

/** Talep rozeti: ▲ talep arttı (taban sıra küçüldü), ▼ azaldı, yuvarlanınca 0 ise düz çizgi. */
export function DegisimRozeti({ oran, kucuk = false }: { oran: number; kucuk?: boolean }) {
  const yuzde = Math.round(oran * 100);
  const yon = yuzde < 0 ? 'artis' : yuzde > 0 ? 'dusus' : 'ayni';
  return (
    <span className={`degisim ${yon}${kucuk ? ' kucuk' : ''}`}>
      <span aria-hidden="true">{yon === 'artis' ? '▲' : yon === 'dusus' ? '▼' : '–'}</span>
      <span className="num">{Math.abs(yuzde)}%</span>
      <span className="gizli">{yon === 'artis' ? t('talep arttı') : yon === 'dusus' ? t('talep azaldı') : t('pek değişmedi')}</span>
    </span>
  );
}
