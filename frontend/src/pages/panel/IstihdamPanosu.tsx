import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { tumIstihdamGetir } from '../../api/katalog';
import { SayfaHatasi } from '../../components/Durum';
import { eksenStili, Grafik, temelAyarlar, useRenkler } from '../../components/Grafik';
import { Kutucuk } from '../../components/Kutucuk';
import type { BolumIstihdam } from '../../data/tipler';
import { useVeri } from '../../data/useVeri';
import { sayi, t, isim } from '../../i18n';
import { bolumSlug } from '../../lib/bolumler';
import { kaynakYazisi } from '../../lib/kaynak';
import { doluSayilar } from '../../lib/sira';
import { ortanca, PanoBasligi, PanoIskeleti, PuanTuruSecici, suz, usePanoVerisi, useSuzgecler } from './ortak';

/** Bir bölümün özeti: TÜİK iş bulma oranı ve YÖK Atlas'tan girme zorluğu (programlarının ortanca taban sırası). */
interface Satir {
  ad: string;
  oran: number;
  /** İlk ve son yıl arasındaki fark, yüzde puan (tek yıl varsa null) */
  degisim: number | null;
  ilkIsAy: number | null;
  sira: number;
  program: number;
}

/**
 * /panel/istihdam — "Mezunlar iş buluyor mu?" (girişli; bizim yorumumuz).
 * Her bölümde TÜİK'in mezun istihdam oranı ile o bölüme girmenin zorluğu yan yana konur. Ortancalara göre dört
 * gruba ayrılır; öne çıkanlar "kolay girilip iş bulma oranı yüksek" ve "zor girilip iş bulma oranı düşük" olanlar.
 * TÜİK oranı bölüm (alan) düzeyindedir, okul farkını göstermez; bunu sayfada da söylüyoruz.
 */
export function IstihdamPanosu() {
  const pano = usePanoVerisi();
  const istihdam = useVeri<Map<string, BolumIstihdam>>(tumIstihdamGetir, []);
  const s = useSuzgecler();
  const [odak, setOdak] = useState<'hepsi' | 'yesil' | 'kirmizi'>('hepsi');

  const sonuc = useMemo(() => {
    if (!pano.veri || !istihdam.veri) return null;
    const bolumler = new Map<string, number[]>();
    for (const p of suz(pano.veri.programlar, { pt: s.pt })) {
      bolumler.set(p.bolum, [...(bolumler.get(p.bolum) ?? []), ...doluSayilar([p.tabanSira])]);
    }
    const satirlar: Satir[] = [];
    bolumler.forEach((siralar, ad) => {
      const ist = istihdam.veri!.get(ad);
      if (!ist?.yillar.length || !siralar.length) return;
      const ilk = ist.yillar[0];
      const son = ist.yillar[ist.yillar.length - 1];
      satirlar.push({
        ad,
        oran: son.oran,
        degisim: ist.yillar.length > 1 ? son.oran - ilk.oran : null,
        ilkIsAy: ist.ilkIsAy,
        sira: ortanca(siralar),
        program: siralar.length,
      });
    });
    const ortaSira = ortanca(satirlar.map((x) => x.sira));
    const ortaOran = ortanca(satirlar.map((x) => x.oran));
    const yillar = [...istihdam.veri.values()].flatMap((b) => b.yillar.map((y) => y.yil));
    return {
      satirlar: [...satirlar].sort((a, b) => b.oran - a.oran),
      ortaSira,
      ortaOran,
      sonYil: yillar.length ? Math.max(...yillar) : null,
      ilkYil: yillar.length ? Math.min(...yillar) : null,
      firsat: satirlar.filter((x) => x.sira > ortaSira && x.oran >= ortaOran).sort((a, b) => b.oran - a.oran || b.sira - a.sira),
      dikkat: satirlar.filter((x) => x.sira <= ortaSira && x.oran < ortaOran).sort((a, b) => a.oran - b.oran || a.sira - b.sira),
      ilkIsOrta: ortanca(satirlar.map((x) => x.ilkIsAy).filter((v): v is number => v !== null)),
    };
  }, [pano.veri, istihdam.veri, s.pt]);

  if (pano.hata || istihdam.hata) return <SayfaHatasi />;

  return (
    <>
      <PanoBasligi
        baslik={t('Mezunlar iş buluyor mu?')}
        aciklama={t('Her bölümde mezunların iş bulma oranı ve o bölüme girmenin zorluğu yan yana.')}
      />

      <div className="filtreler">
        <PuanTuruSecici deger={s.pt} degistir={(v) => s.ayarla({ pt: v })} />
      </div>

      {!sonuc ? (
        <PanoIskeleti />
      ) : sonuc.satirlar.length === 0 ? (
        <p className="kart liste-bos">{t('Bu puan türünde istihdam verisi olan bölüm yok.')}</p>
      ) : (
        <>
          <section className="kutucuklar dort" aria-label={t('Özet')}>
            <Kutucuk ikon="kitap" deger={sayi(sonuc.satirlar.length)} etiket={t('bölümün istihdam verisi var')} />
            <Kutucuk ikon="kisiler" deger={`%${sayi(sonuc.ortaOran)}`} etiket={t('ortanca iş bulma oranı')} not={sonuc.sonYil ? t('{y} mezunları', { y: sonuc.sonYil }) : undefined} />
            <Kutucuk ikon="yildiz" deger={sayi(sonuc.firsat.length)} etiket={t('bölüm: kolay girilir, iş bulma yüksek')} />
            <Kutucuk ikon="koltuk" deger={sonuc.ilkIsOrta ? t('{n} ay', { n: sayi(sonuc.ilkIsOrta) }) : '–'} etiket={t('ilk işe girme süresi (ortanca)')} />
          </section>

          <section className="kart" aria-labelledby="is-harita">
            <h2 id="is-harita">{t('Girme zorluğu ve iş bulma')}</h2>
            <p className="kart-alt">
              {t('Her nokta bir bölüm ve adı yanında yazıyor; büyük nokta çok programlı bölüm demek. Sığmayan isimler için üstten yalnız yeşil ya da kırmızı grubu seç. Sağa gittikçe girmek kolaylaşır, yukarı çıktıkça iş bulma oranı artar. Yeşil ve kırmızı alanlar öne çıkan bölgeler; bir noktaya basınca bölümün sayfası açılır.')}
            </p>
            <div className="seg-kucuk is-odak" role="group" aria-label={t('Grafikte hangi bölümler görünsün?')}>
              {(
                [
                  ['hepsi', t('Hepsi'), sonuc.satirlar.length, 'mavi'],
                  ['yesil', t('Kolay girilir, iş bulma yüksek'), sonuc.firsat.length, 'yesil'],
                  ['kirmizi', t('Zor girilir, iş bulma düşük'), sonuc.dikkat.length, 'kirmizi'],
                ] as const
              ).map(([k, ad, n, c]) => (
                <button key={k} type="button" aria-pressed={odak === k} onClick={() => setOdak(k)}>
                  <i className={`nokta ${c}`} aria-hidden="true" /> {ad} <b className="num">{sayi(n)}</b>
                </button>
              ))}
            </div>
            <Dagilim satirlar={odak === 'yesil' ? sonuc.firsat : odak === 'kirmizi' ? sonuc.dikkat : sonuc.satirlar} odak={odak} ortaSira={sonuc.ortaSira} ortaOran={sonuc.ortaOran} />
          </section>

          <div className="iki-sutun">
            <section className="kart" aria-labelledby="is-firsat">
              <h2 id="is-firsat">{t('Kolay girilip iş bulma oranı yüksek olanlar')}</h2>
              <p className="kart-alt">{t('Taban sırası ortancadan büyük, iş bulma oranı ortancadan yüksek bölümler.')}</p>
              <BolumListesi satirlar={sonuc.firsat.slice(0, 8)} ton="yesil" />
            </section>
            <section className="kart" aria-labelledby="is-dikkat">
              <h2 id="is-dikkat">{t('Zor girilip iş bulma oranı düşük olanlar')}</h2>
              <p className="kart-alt">{t('Girmek için iyi sıra gerekiyor ama mezunların iş bulma oranı ortancanın altında.')}</p>
              <BolumListesi satirlar={sonuc.dikkat.slice(0, 8)} ton="kirmizi" />
            </section>
          </div>

          <section className="kart" aria-labelledby="is-tum">
            <h2 id="is-tum">{t('Bütün bölümler')}</h2>
            <p className="kart-alt">{t('İş bulma oranına göre, en yüksekten.')}</p>
            <div className="tablo-kap">
              <table className="tablo kucuk-tablo">
                <caption className="gizli">{t('Bölümlere göre iş bulma oranı ve girme zorluğu')}</caption>
                <thead>
                  <tr>
                    <th scope="col">{t('Bölüm')}</th>
                    <th scope="col">{t('İş bulma oranı')}</th>
                    <th scope="col" title={t('İş bulma oranının ilk yıldan son yıla farkı, yüzde puan olarak')}>
                      {t('Değişim')} <small>({t('puan')}, {sonuc.ilkYil}→{sonuc.sonYil})</small>
                    </th>
                    <th scope="col">{t('İlk iş')}</th>
                    <th scope="col">{t('Ortanca taban sıra')}</th>
                    <th scope="col">{t('Program')}</th>
                  </tr>
                </thead>
                <tbody>
                  {sonuc.satirlar.map((x) => (
                    <tr key={x.ad}>
                      <th scope="row">
                        <Link to={`/bolum/${bolumSlug(x.ad)}`}>{isim(x.ad)}</Link>
                      </th>
                      <td className="num">%{sayi(x.oran)}</td>
                      <td className={`num ${x.degisim === null || Math.round(x.degisim) === 0 ? '' : x.degisim > 0 ? 'is-art' : 'is-azal'}`}>
                        {x.degisim === null ? '–' : Math.round(x.degisim) === 0 ? '0' : `${x.degisim > 0 ? '▲ +' : '▼ '}${sayi(Math.round(x.degisim))}`}
                      </td>
                      <td className="num">{x.ilkIsAy === null ? '–' : t('{n} ay', { n: sayi(x.ilkIsAy) })}</td>
                      <td className="num">{sayi(x.sira)}</td>
                      <td className="num">{sayi(x.program)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <p className="kaynak">
            {kaynakYazisi(t('TÜİK, Yükseköğretim Mezunları İşgücü İstatistikleri; YÖK Atlas'))}{' '}
            {t('TÜİK oranı bölüm (alan) düzeyindedir, okullar arasındaki farkı göstermez. Değişim: iş bulma oranının ilk yıldan son yıla farkı, yüzde puan olarak. Ör. +3 = oran 3 puan arttı.')}
          </p>
        </>
      )}
    </>
  );
}

function BolumListesi({ satirlar, ton }: { satirlar: Satir[]; ton: 'yesil' | 'kirmizi' }) {
  if (!satirlar.length) return <p className="liste-bos">{t('Bu grupta bölüm yok.')}</p>;
  return (
    <ul className={`doluluk-liste bos-liste ${ton}`}>
      {satirlar.map((x) => (
        <li key={x.ad}>
          <Link className="dl-ad" to={`/bolum/${bolumSlug(x.ad)}`}>
            {isim(x.ad)}
            <small>{t('ortanca taban sıra {s} · {n} program', { s: sayi(x.sira), n: sayi(x.program) })}</small>
          </Link>
          <span className="dl-cubuk" aria-hidden="true">
            <i style={{ width: `${x.oran}%` }} />
          </span>
          <span className="dl-oran num">%{sayi(x.oran)}</span>
        </li>
      ))}
    </ul>
  );
}

function Dagilim({ satirlar, odak, ortaSira, ortaOran }: { satirlar: Satir[]; odak: string; ortaSira: number; ortaOran: number }) {
  const r = useRenkler();
  const git = useNavigate();
  const ayarlar = useMemo(() => {
    const temel = temelAyarlar(r);
    const firsatMi = (x: Satir) => x.sira > ortaSira && x.oran >= ortaOran;
    const dikkatMi = (x: Satir) => x.sira <= ortaSira && x.oran < ortaOran;
    const renk = (x: Satir) => (firsatMi(x) ? r.green : dikkatMi(x) ? r.coral : r.blue);
    // Her noktanın adı yazılır; üst üste binenler gizlenir. Önce yeşil ve kırmızı bölgeler, sonra büyük bölümler yazılır.
    const onem = (x: Satir) => (firsatMi(x) || dikkatMi(x) ? 1e6 : 0) + x.program;
    const sirali = [...satirlar].sort((a, b) => onem(b) - onem(a));
    const kisa = (ad: string) => (isim(ad).length > 30 ? `${isim(ad).slice(0, 29)}…` : isim(ad));
    return {
      ...temel,
      grid: { left: 8, right: 24, top: 40, bottom: 36, containLabel: true },
      tooltip: {
        ...(temel.tooltip as object),
        trigger: 'item',
        formatter: (p: { data: { ad: string; program: number; value: [number, number] } }) =>
          `<b>${isim(p.data.ad)}</b><br>${t('İş bulma oranı')}: %${sayi(p.data.value[1])}<br>${t('Ortanca taban sıra')}: ${sayi(p.data.value[0])}<br>${t('{n} program', { n: sayi(p.data.program) })}`,
      },
      xAxis: {
        type: 'log',
        name: t('Ortanca taban sıra (sağa doğru girmek kolaylaşır)'),
        nameLocation: 'middle',
        nameGap: 28,
        ...eksenStili(r),
        axisLabel: { ...eksenStili(r).axisLabel, formatter: (v: number) => sayi(v) },
      },
      yAxis: { type: 'value', name: t('İş bulma oranı, %'), nameLocation: 'end', nameTextStyle: { align: 'left', padding: [0, 0, 6, 0] }, min: (v: { min: number }) => Math.max(0, Math.floor(v.min / 10) * 10), max: 100, ...eksenStili(r) },
      series: [
        {
          type: 'scatter',
          cursor: 'pointer',
          symbolSize: (_v: number[], o: { data: { program: number } }) => 9 + Math.min(14, Math.sqrt(o.data.program) * 1.6),
          labelLayout: { hideOverlap: true, dx: 2 },
          data: sirali.map((x) => ({
            ad: x.ad,
            program: x.program,
            value: [x.sira, x.oran],
            itemStyle: { color: renk(x), opacity: 0.88, borderColor: r.card, borderWidth: 1 },
            label: { show: true, position: 'right', formatter: kisa(x.ad), color: r.ink, fontSize: 11, fontWeight: 600 },
          })),
          markArea: {
            silent: true,
            data: [
              [{ xAxis: ortaSira, yAxis: ortaOran, itemStyle: { color: r.green, opacity: 0.1 } }, { xAxis: 'max', yAxis: 'max' }],
              [{ xAxis: 'min', yAxis: 'min', itemStyle: { color: r.coral, opacity: 0.1 } }, { xAxis: ortaSira, yAxis: ortaOran }],
            ],
          },
          markLine: {
            silent: true,
            symbol: 'none',
            lineStyle: { color: r.muted, type: 'dashed' },
            label: { show: false },
            data: [{ xAxis: ortaSira }, { yAxis: ortaOran }],
          },
        },
      ],
    };
  }, [r, satirlar, ortaSira, ortaOran]);
  return (
    <Grafik key={odak}
      ayarlar={ayarlar}
      yukseklik={640}
      etiket={t('Girme zorluğu ve iş bulma')}
      tikla={(p) => {
        const ad = (p as { data?: { ad?: string } }).data?.ad;
        if (ad) git(`/bolum/${bolumSlug(ad)}`);
      }}
    />
  );
}
