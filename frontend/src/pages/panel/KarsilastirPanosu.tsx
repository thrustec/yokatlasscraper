import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { IndirmeDugmeleri, type IndirilecekVeri } from '../../components/IndirmeDugmeleri';
import { SayfaHatasi } from '../../components/Durum';
import { dolmadiSerisi, eksenStili, Grafik, temelAyarlar, useRenkler } from '../../components/Grafik';
import { PT_ADI } from '../../data/sabitler';
import type { ProgramOzet, YilVerisi } from '../../data/tipler';
import { puanYaz, sayi, t, isim } from '../../i18n';
import { sade } from '../../lib/metin';
import { isaretliYuzde, PanoBasligi, PanoIskeleti, usePanoVerisi, useSuzgecler, yuzde } from './ortak';
import { degisimOrani, dolulukOrani, siraFarki } from '../../lib/sira';
import { kaynakYazisi } from '../../lib/kaynak';

const EN_COK = 5;

/**
 * /karsilastir/programlar (herkese açık) — beş programa kadar yan yana.
 * Renkle ayırmak yerine her program kendi küçük grafiğinde gösterilir (aynı ölçek); karşılaştırma tablosu altta.
 */
export function KarsilastirPanosu() {
  const { veri, hata } = usePanoVerisi();
  const s = useSuzgecler();
  const pDegeri = s.params.get('p') ?? '';
  const idler = useMemo(
    () =>
      pDegeri
        ? pDegeri
            .split(',')
            .map(Number)
            .filter((x) => Number.isInteger(x) && x >= 0)
        : [],
    [pDegeri],
  );

  // İlk açılışta boş görünmesin: en zor girilen üç Bilgisayar Mühendisliği programı.
  useEffect(() => {
    if (!veri || s.params.has('p')) return;
    const ornek = veri.programlar
      .filter((x) => x.ad === 'Bilgisayar Mühendisliği')
      .sort((a, b) => siraFarki(a.tabanSira, b.tabanSira))
      .slice(0, 3)
      .map((x) => x.id);
    s.ayarla({ p: ornek.join(',') });
  }, [veri]); // eslint-disable-line react-hooks/exhaustive-deps

  const secili = useMemo(() => {
    if (!veri) return [];
    const m = new Map(veri.programlar.map((x) => [x.id, x]));
    return idler.map((id) => m.get(id)).filter((x): x is ProgramOzet => !!x);
  }, [veri, idler]);

  const ekle = (id: number) => {
    if (idler.includes(id) || idler.length >= EN_COK) return;
    s.ayarla({ p: [...idler, id].join(',') });
  };
  // Hepsi çıkarılınca boş değer kalır (p=), böylece örnek seçim geri gelmez.
  const cikar = (id: number) => {
    const yeni = new URLSearchParams(s.params);
    yeni.set('p', idler.filter((x) => x !== id).join(','));
    s.degistir(yeni);
  };

  if (hata) return <SayfaHatasi />;

  return (
    <>
      <PanoBasligi baslik={t('Program karşılaştır')} aciklama={t('Beş programa kadar seç, yan yana gör.')} />

      {!veri ? (
        <PanoIskeleti />
      ) : (
        <>
          <section className="kart" aria-labelledby="kr-sec">
            <h2 id="kr-sec" className="gizli">
              {t('Programları seç')}
            </h2>
            <ul className="secilenler" aria-label={t('Seçilen programlar')}>
              {secili.map((p) => (
                <li key={p.id}>
                  <span>
                    <b>{isim(p.ad)}</b> <small>{p.universiteKisa}</small>
                  </span>
                  <button
                    type="button"
                    onClick={() => cikar(p.id)}
                    aria-label={t('{ad} listeden çıkar', {
                      ad: `${isim(p.ad)}, ${p.universiteKisa}`,
                    })}
                  >
                    ×
                  </button>
                </li>
              ))}
              {secili.length === 0 && <li className="bos">{t('Henüz program seçmedin.')}</li>}
            </ul>
            {secili.length < EN_COK ? (
              <ProgramEkle programlar={veri.programlar} haric={idler} ekle={ekle} />
            ) : (
              <p className="kart-alt">{t('En fazla beş program karşılaştırılabilir. Yenisini eklemek için birini çıkar.')}</p>
            )}
          </section>

          {secili.length > 0 && (
            <>
              <section className="kart" aria-labelledby="kr-grafik">
                <h2 id="kr-grafik">{t('Dört yılda taban sıra')}</h2>
                <p className="kart-alt">
                  {t('Her program kendi grafiğinde, hepsi aynı ölçekte. Bu yıl koyu renkte. Kesik çizgili kutu: o yıl kontenjan dolmadı, taban sıra yok.')}
                </p>
                <KucukGrafikler programlar={secili} yillar={veri.yillar} />
              </section>
              <section className="kart" aria-labelledby="kr-tablo">
                <h2 id="kr-tablo">{t('Yan yana')}</h2>
                <KarsilastirmaTablosu programlar={secili} yillar={veri.yillar} />
              </section>
            </>
          )}
          <p className="kaynak">{kaynakYazisi('YÖK Atlas')}</p>
        </>
      )}
    </>
  );
}

function ProgramEkle({ programlar, haric, ekle }: { programlar: ProgramOzet[]; haric: number[]; ekle: (id: number) => void }) {
  const [q, setQ] = useState('');
  const sonuc = useMemo(() => {
    const parcalar = sade(q).split(/\s+/).filter(Boolean);
    if (!parcalar.length) return [];
    return programlar
      .filter((x) => !haric.includes(x.id))
      .filter((x) => {
        const metin = sade(`${x.ad} ${isim(x.ad)} ${x.universiteAd} ${x.universiteKisa} ${x.ilAd}`);
        return parcalar.every((p) => metin.includes(p));
      })
      .sort((a, b) => siraFarki(a.tabanSira, b.tabanSira))
      .slice(0, 8);
  }, [q, programlar, haric]);

  return (
    <div className="program-ekle">
      <label htmlFor="kr-q">{t('Program ekle')}</label>
      <input
        id="kr-q"
        className="inp"
        type="search"
        autoComplete="off"
        placeholder={t('Örnek: hukuk ankara')}
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && sonuc[0]) {
            ekle(sonuc[0].id);
            setQ('');
          }
        }}
      />
      {q && (
        <ul className="ekle-sonuc" aria-live="polite">
          {sonuc.map((x) => (
            <li key={x.id}>
              <button
                type="button"
                onClick={() => {
                  ekle(x.id);
                  setQ('');
                }}
              >
                <span>
                  <b>{isim(x.ad)}</b>
                  <small>
                    {x.universiteKisa} · {x.ilAd} · {t(x.tur)}
                  </small>
                </span>
                <span className="num">{sayi(x.tabanSira)}</span>
              </button>
            </li>
          ))}
          {sonuc.length === 0 && <li className="liste-bos">{t('Eşleşen program yok.')}</li>}
        </ul>
      )}
    </div>
  );
}

function KucukGrafikler({ programlar, yillar }: { programlar: ProgramOzet[]; yillar: Map<number, YilVerisi[]> }) {
  const r = useRenkler();
  const enBuyuk = Math.max(...programlar.flatMap((p) => (yillar.get(p.id) ?? []).map((y) => y.tabanSira ?? 0)), 1);
  return (
    <div className="kucuk-grafikler">
      {programlar.map((p) => {
        const y = yillar.get(p.id) ?? [];
        return (
          <figure key={p.id}>
            <figcaption>
              <Link to={`/program/${p.id}`}>
                <b>{isim(p.ad)}</b>
              </Link>
              <small>
                {p.universiteKisa} · {p.ilAd}
              </small>
            </figcaption>
            <Grafik
              yukseklik={190}
              etiket={t('{ad}: taban sıra {v}', {
                ad: `${isim(p.ad)}, ${p.universiteKisa}`,
                v: y.map((x) => `${x.yil} ${sayi(x.tabanSira)}`).join(', '),
              })}
              ayarlar={{
                ...temelAyarlar(r),
                tooltip: {
                  ...(temelAyarlar(r).tooltip as object),
                  valueFormatter: (v: number) => sayi(v),
                },
                grid: {
                  left: 4,
                  right: 4,
                  top: 22,
                  bottom: 4,
                  containLabel: true,
                },
                xAxis: {
                  type: 'category',
                  data: y.map((x) => String(x.yil).slice(2)),
                  ...eksenStili(r),
                  axisLabel: {
                    ...eksenStili(r).axisLabel,
                    formatter: (v: string) => `’${v}`,
                  },
                  splitLine: { show: false },
                },
                yAxis: { type: 'value', max: enBuyuk, show: false },
                series: [
                  {
                    name: t('Taban sıra'),
                    type: 'bar',
                    barMaxWidth: 30,
                    barGap: '-100%',
                    data: y.map((x, i) => ({
                      value: x.tabanSira,
                      itemStyle: {
                        color: i === y.length - 1 ? r.blue : r.r2,
                        borderRadius: [4, 4, 0, 0],
                      },
                    })),
                    label: {
                      show: true,
                      position: 'top',
                      color: r.ink,
                      fontSize: 11,
                      fontWeight: 700,
                      formatter: (o: { value: number; dataIndex: number }) => (o.dataIndex === y.length - 1 || o.dataIndex === 0 ? sayi(o.value) : ''),
                    },
                  },
                  dolmadiSerisi(
                    r,
                    y.map((x) => x.tabanSira),
                    enBuyuk * 0.12,
                    30,
                    false,
                    y,
                  ),
                ],
              }}
            />
          </figure>
        );
      })}
    </div>
  );
}

function KarsilastirmaTablosu({ programlar, yillar }: { programlar: ProgramOzet[]; yillar: Map<number, YilVerisi[]> }) {
  const satirlar: {
    ad: string;
    deger: (p: ProgramOzet, y: YilVerisi[]) => string;
    guclu?: boolean;
  }[] = [
    { ad: 'Üniversite', deger: (p) => p.universiteAd },
    { ad: 'Şehir', deger: (p) => p.ilAd },
    { ad: 'Tür', deger: (p) => t(p.tur) },
    { ad: 'Puan türü', deger: (p) => PT_ADI[p.puanTuru] },
    { ad: 'Öğretim dili', deger: (p) => t(p.ogretimDili) },
    { ad: 'Burs', deger: (p) => (p.burs ? t(p.burs) : '–') },
    {
      ad: 'Yıllık ücret',
      deger: (p) => (p.ucret ? `${sayi(p.ucret)} TL` : p.tur === 'Devlet' ? t('Ücretsiz') : '–'),
    },
    { ad: 'Kontenjan', deger: (p) => sayi(p.kontenjan) },
    { ad: 'Taban sıra (2026)', deger: (p) => sayi(p.tabanSira), guclu: true },
    { ad: 'Taban puan (2026)', deger: (p) => puanYaz(p.tabanPuan) },
    {
      ad: 'Taban puan, yıl yıl',
      deger: (_p, y) => (y.some((x) => x.tabanPuan !== null) ? y.map((x) => `’${String(x.yil).slice(2)} ${puanYaz(x.tabanPuan)}`).join(' · ') : '–'),
    },
    {
      ad: 'Taban sırada 4 yıllık değişim',
      deger: (_p, y) => {
        const d = y.length > 1 ? degisimOrani(y[0].tabanSira, y[y.length - 1].tabanSira) : null;
        return d === null ? '–' : isaretliYuzde(d);
      },
    },
    {
      ad: 'Doluluk (2026)',
      deger: (_p, y) => {
        const s = y[y.length - 1];
        const d = dolulukOrani(s);
        return d === null ? '–' : yuzde(d);
      },
    },
  ];
  const indirilecek = (): IndirilecekVeri => ({
    basliklar: ['', ...programlar.map((p) => `${isim(p.ad)} (${p.universiteKisa})`)],
    satirlar: satirlar.map((s) => [t(s.ad), ...programlar.map((p) => s.deger(p, yillar.get(p.id) ?? []))]),
  });
  return (
    <>
    <div className="tablo-kap">
      <table className="tablo kucuk-tablo karsi-tablo">
        <thead>
          <tr>
            <td />
            {programlar.map((p) => (
              <th key={p.id} scope="col">
                <Link to={`/program/${p.id}`}>{isim(p.ad)}</Link>
                <small className="tur">{p.universiteKisa}</small>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {satirlar.map((s) => (
            <tr key={s.ad}>
              <th scope="row">{t(s.ad)}</th>
              {programlar.map((p) => (
                <td key={p.id} className={s.guclu ? 'num guclu' : 'num'}>
                  {s.deger(p, yillar.get(p.id) ?? [])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    <IndirmeDugmeleri ad="unirota-program-karsilastirma" hazirla={indirilecek} />
    </>
  );
}
