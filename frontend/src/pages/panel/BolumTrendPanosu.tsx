import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { SayfaHatasi } from '../../components/Durum';
import { DegisimRozeti } from '../../components/DegisimListesi';
import { Kutucuk } from '../../components/Kutucuk';
import type { YilVerisi } from '../../data/tipler';
import { sayi, t, isim } from '../../i18n';
import { bolumSlug } from '../../lib/bolumler';
import { siraOzeti, type SiraSinifi } from '../../lib/icgoruler';
import { kaynakYazisi } from '../../lib/kaynak';
import { ortanca, PanoBasligi, PanoIskeleti, PuanTuruSecici, suz, usePanoVerisi, useSuzgecler } from './ortak';

interface Satir {
  ad: string;
  program: number;
  sinif: SiraSinifi;
  ilk: number;
  son: number;
  oran: number;
  yillar: string;
  kontenjanOran: number | null;
}

type Yon = 'hepsi' | 'zorlasiyor' | 'kolaylasiyor' | 'sabit' | 'dalgali';
const YONLER: [Yon, string][] = [
  ['hepsi', 'Hepsi'],
  ['zorlasiyor', 'Girmesi zorlaşanlar'],
  ['kolaylasiyor', 'Kolaylaşanlar'],
  ['sabit', 'Sabit'],
  ['dalgali', 'Dalgalı'],
];
const SINIF_AD: Record<SiraSinifi, string> = {
  zorlasiyor: 'girmesi zorlaşıyor',
  kolaylasiyor: 'girmesi kolaylaşıyor',
  sabit: 'sabit',
  sicrama: 'son yıl sıçrama',
  dalgali: 'dalgalı',
  yetersiz: '',
};

/** /panel/bolum-trend (girişli) — bölüm bazında taban sıra yönü: bir bölümün bütün okullarının ortancası dört yılda nasıl gitti? */
export function BolumTrendPanosu() {
  const { veri, hata } = usePanoVerisi();
  const s = useSuzgecler();
  const [yon, setYon] = useState<Yon>('zorlasiyor');
  const [arama, setArama] = useState('');
  const [enAz, setEnAz] = useState(3);
  const [hepsi, setHepsi] = useState(false);

  const satirlar = useMemo(() => {
    if (!veri) return [];
    const bolumler = new Map<string, { sira: Map<number, number[]>; kont: Map<number, number>; program: number }>();
    for (const p of suz(veri.programlar, { pt: s.pt })) {
      const b = bolumler.get(p.bolum) ?? { sira: new Map(), kont: new Map(), program: 0 };
      b.program++;
      for (const y of veri.yillar.get(p.id) ?? []) {
        if (y.tabanSira && y.tabanSira > 0) b.sira.set(y.yil, [...(b.sira.get(y.yil) ?? []), y.tabanSira]);
        if (y.kontenjan) b.kont.set(y.yil, (b.kont.get(y.yil) ?? 0) + y.kontenjan);
      }
      bolumler.set(p.bolum, b);
    }
    const out: Satir[] = [];
    bolumler.forEach((b, ad) => {
      // Bölümün ortancası her yıl için hesaplanır; sırası olmayan yıl atlanır (0 sayılmaz).
      const seri: YilVerisi[] = [...b.sira].sort((a, c) => a[0] - c[0]).map(([yil, l]) => ({ yil, tabanSira: ortanca(l), tabanPuan: null, kontenjan: null, yerlesen: 0 }));
      const o = siraOzeti(seri);
      if (o.sinif === 'yetersiz') return;
      const ky = [...b.kont].sort((a, c) => a[0] - c[0]);
      out.push({
        ad,
        program: b.program,
        sinif: o.sinif,
        ilk: o.ilk,
        son: o.son,
        oran: o.oran,
        yillar: `${o.yillar[0]}–${o.yillar[o.yillar.length - 1]}`,
        kontenjanOran: ky.length > 1 && ky[0][1] ? (ky[ky.length - 1][1] - ky[0][1]) / ky[0][1] : null,
      });
    });
    return out;
  }, [veri, s.pt]);

  const sayim = useMemo(() => {
    const m: Record<string, number> = { hepsi: 0 };
    satirlar
      .filter((x) => x.program >= enAz)
      .forEach((x) => {
        const k = x.sinif === 'sicrama' ? 'dalgali' : x.sinif;
        m[k] = (m[k] ?? 0) + 1;
        m.hepsi++;
      });
    return m;
  }, [satirlar, enAz]);

  const liste = useMemo(
    () =>
      satirlar
        .filter((x) => x.program >= enAz)
        .filter((x) => (yon === 'hepsi' ? true : yon === 'dalgali' ? x.sinif === 'dalgali' || x.sinif === 'sicrama' : x.sinif === yon))
        .filter((x) => !arama || isim(x.ad).toLocaleLowerCase('tr').includes(arama.toLocaleLowerCase('tr')))
        .sort((a, b) => Math.abs(b.oran) - Math.abs(a.oran)),
    [satirlar, yon, arama, enAz],
  );
  const gorunen = hepsi ? liste : liste.slice(0, 25);

  if (hata) return <SayfaHatasi />;
  return (
    <>
      <PanoBasligi baslik={t('Bölüm trendleri')} aciklama={t('Bir bölümün bütün okullarının ortanca taban sırası dört yılda hangi yöne gitti?')} />
      <div className="filtreler">
        <PuanTuruSecici deger={s.pt} degistir={(v) => s.ayarla({ pt: v })} />
        <div className="f">
          <label htmlFor="bt-ara">{t('Bölüm ara')}</label>
          <input id="bt-ara" className="inp" value={arama} onChange={(e) => { setArama(e.target.value); setHepsi(false); }} placeholder={t('ör. hemşirelik')} />
        </div>
        <div className="f">
          <label htmlFor="bt-az">{t('En az program sayısı')}</label>
          <div className="selw">
            <select id="bt-az" className="inp" value={enAz} onChange={(e) => { setEnAz(Number(e.target.value)); setHepsi(false); }}>
              {[1, 3, 5, 10].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {!veri ? (
        <PanoIskeleti />
      ) : (
        <>
          <section className="kutucuklar dort" aria-label={t('Özet')}>
            <Kutucuk ikon="kitap" deger={sayi(sayim.hepsi)} etiket={t('bölüm değerlendirildi')} />
            <Kutucuk ikon="grafik" deger={sayi(sayim.zorlasiyor ?? 0)} etiket={t('bölümde girmek zorlaşıyor')} />
            <Kutucuk ikon="bos" deger={sayi(sayim.kolaylasiyor ?? 0)} etiket={t('bölümde girmek kolaylaşıyor')} />
            <Kutucuk ikon="terazi" deger={sayi(sayim.sabit ?? 0)} etiket={t('bölüm sabit kaldı')} />
          </section>

          <section className="kart" aria-labelledby="bt-liste">
            <h2 id="bt-liste">{t('Bölümler yönüne göre')}</h2>
            <p className="kart-alt">{t('Sayı küçülüyorsa girmek zorlaşıyor demektir. Değişimi en büyük olandan başlayarak sıralandı.')}</p>
            <div className="seg-kucuk" role="group" aria-label={t('Yön')}>
              {YONLER.map(([k, ad]) => (
                <button key={k} type="button" aria-pressed={yon === k} onClick={() => { setYon(k); setHepsi(false); }}>
                  {t(ad)} <span className="num">{sayi(sayim[k] ?? 0)}</span>
                </button>
              ))}
            </div>
            {liste.length === 0 ? (
              <p className="liste-bos">{t('Bu süzgeçle bölüm yok.')}</p>
            ) : (
              <div className="tablo-kap">
                <table className="tablo kucuk-tablo gb-tablo">
                  <caption className="gizli">{t('Bölümlere göre taban sıra yönü')}</caption>
                  <thead>
                    <tr>
                      <th scope="col">{t('Bölüm')}</th>
                      <th scope="col" className="sag">{t('Program')}</th>
                      <th scope="col" className="sag">{t('Ortanca taban sıra')}</th>
                      <th scope="col" className="sag">{t('Değişim')}</th>
                      <th scope="col">{t('Yön')}</th>
                      <th scope="col" className="sag">{t('Kontenjan değişimi')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {gorunen.map((x) => (
                      <tr key={x.ad}>
                        <th scope="row">
                          <Link to={`/bolum/${bolumSlug(x.ad)}`}>{isim(x.ad)}</Link>
                        </th>
                        <td className="sag num">{sayi(x.program)}</td>
                        <td className="sag num">
                          {sayi(x.ilk)} → {sayi(x.son)} <small className="tur">{x.yillar}</small>
                        </td>
                        <td className="sag">
                          <DegisimRozeti oran={x.oran} kucuk />
                        </td>
                        <td>{t(SINIF_AD[x.sinif])}</td>
                        <td className="sag num">{x.kontenjanOran === null ? '–' : `${x.kontenjanOran > 0 ? '+' : ''}${Math.round(x.kontenjanOran * 100)}%`}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {!hepsi && liste.length > 25 && (
              <div className="daha">
                <button type="button" className="btn alt" onClick={() => setHepsi(true)}>
                  {t('Hepsini göster ({n})', { n: sayi(liste.length) })}
                </button>
              </div>
            )}
          </section>
          <p className="kaynak">
            {kaynakYazisi('YÖK Atlas')} {t('Yön, bölümün okullarının her yıl ortanca taban sırasından hesaplanır; nedenini söylemez.')}
          </p>
        </>
      )}
    </>
  );
}
