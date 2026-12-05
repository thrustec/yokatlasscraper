import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import type { ProgramOzet, YilVerisi } from '../data/tipler';
import { sayi, t, isim } from '../i18n';
import { siraOzeti, type SiraSinifi } from '../lib/icgoruler';
import { DegisimRozeti } from './DegisimListesi';

type Yon = 'hepsi' | 'zorlasiyor' | 'kolaylasiyor' | 'sabit' | 'dalgali';
const YONLER: [Yon, string][] = [
  ['hepsi', 'Hepsi'],
  ['zorlasiyor', 'Girmesi zorlaşanlar'],
  ['kolaylasiyor', 'Kolaylaşanlar'],
  ['sabit', 'Sabit kalanlar'],
  ['dalgali', 'Dalgalı olanlar'],
];
const SINIF_AD: Record<SiraSinifi, string> = {
  zorlasiyor: 'girmesi zorlaşıyor',
  kolaylasiyor: 'girmesi kolaylaşıyor',
  sabit: 'sabit',
  sicrama: 'son yıl sıçrama',
  dalgali: 'dalgalı',
  yetersiz: '',
};

/** Yükselen / düşen radarı: seçili programları dört yıllık taban sıra yönüne göre sınıflar (herkese açık, ham sayıdan). */
export function Radar({ programlar, yillar }: { programlar: ProgramOzet[]; yillar: Map<number, YilVerisi[]> }) {
  const [yon, setYon] = useState<Yon>('zorlasiyor');
  const [buyuk, setBuyuk] = useState(false);
  const [hepsi, setHepsi] = useState(false);

  const satirlar = useMemo(
    () =>
      programlar
        .map((p) => ({ p, o: siraOzeti(yillar.get(p.id) ?? []) }))
        .filter((x) => x.o.sinif !== 'yetersiz'),
    [programlar, yillar],
  );
  const sayim = useMemo(() => {
    const m: Record<string, number> = { hepsi: satirlar.length };
    satirlar.forEach((x) => {
      const k = x.o.sinif === 'sicrama' ? 'dalgali' : x.o.sinif;
      m[k] = (m[k] ?? 0) + 1;
    });
    return m;
  }, [satirlar]);

  const liste = useMemo(
    () =>
      satirlar
        .filter((x) => (yon === 'hepsi' ? true : yon === 'dalgali' ? x.o.sinif === 'dalgali' || x.o.sinif === 'sicrama' : x.o.sinif === yon))
        .filter((x) => !buyuk || Math.abs(x.o.oran) >= 0.3)
        .sort((a, b) => Math.abs(b.o.oran) - Math.abs(a.o.oran)),
    [satirlar, yon, buyuk],
  );
  const gorunen = hepsi ? liste : liste.slice(0, 20);

  return (
    <section className="kart" aria-labelledby="radar-baslik">
      <h2 id="radar-baslik">{t('Yükselen ve düşen radarı')}</h2>
      <p className="kart-alt">{t('Seçili programlar taban sırasının 3–4 yıllık yönüne göre ayrıldı. Sayı küçülüyorsa girmek zorlaşıyor demektir.')}</p>
      <div className="filtreler">
        <div className="seg-kucuk" role="group" aria-label={t('Yön')}>
          {YONLER.map(([k, ad]) => (
            <button key={k} type="button" aria-pressed={yon === k} onClick={() => { setYon(k); setHepsi(false); }}>
              {t(ad)} <span className="num">{sayi(sayim[k] ?? 0)}</span>
            </button>
          ))}
        </div>
        <label className="onay">
          <input type="checkbox" checked={buyuk} onChange={(e) => { setBuyuk(e.target.checked); setHepsi(false); }} /> {t('Yalnız %30 ve üstü değişenler')}
        </label>
      </div>
      {liste.length === 0 ? (
        <p className="liste-bos">{t('Bu süzgeçle program yok.')}</p>
      ) : (
        <ul className="liste">
          {gorunen.map(({ p, o }) => (
            <li key={p.id}>
              <Link to={`/program/${p.id}`}>
                <span>
                  <b>{isim(p.ad)}</b>
                  <small>
                    {p.universiteKisa} · {p.ilAd} · {t(SINIF_AD[o.sinif])}
                  </small>
                  <small className="num">
                    {sayi(o.ilk)} → {sayi(o.son)} ({o.yillar[0]}–{o.yillar[o.yillar.length - 1]})
                  </small>
                </span>
                <DegisimRozeti oran={o.oran} />
              </Link>
            </li>
          ))}
        </ul>
      )}
      {!hepsi && liste.length > 20 && (
        <div className="daha">
          <button type="button" className="btn alt" onClick={() => setHepsi(true)}>
            {t('Hepsini göster ({n})', { n: sayi(liste.length) })}
          </button>
        </div>
      )}
      <p className="kart-alt">{t('Bu sınıflar yalnız taban sıra sayılarından hesaplanır; nedenini söylemez.')}</p>
    </section>
  );
}
