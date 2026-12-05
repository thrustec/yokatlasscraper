import { ORNEK_MOD } from '../../api/ayarlar';
import { lazy, Suspense, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { ilProfilleriGetir, universiteDetayiGetir, universiteleriGetir } from '../../api/katalog';
import { SayfaHatasi } from '../../components/Durum';
import { eksenStili, Grafik, temelAyarlar, useRenkler } from '../../components/Grafik';
import { Ikon, type IkonAdi } from '../../components/Ikon';
import type { IlProfili, UniversiteDetay } from '../../data/tipler';
import { useVeri } from '../../data/useVeri';
import { DIL, sayi, t } from '../../i18n';
import { ortanca, PanoBasligi, PanoIskeleti, useSuzgecler } from './ortak';

interface Olcu {
  ad: string;
  ikon: IkonAdi;
  deger: (x: IlProfili) => number;
  yaz: (v: number) => string;
  /** Sıralamada küçük değer mi önde (SEGE sırası gibi) */
  kucukOnde?: boolean;
  kaynak: string;
}

const OLCULER: Olcu[] = [
  { ad: 'Nüfus', ikon: 'kisiler', deger: (x) => x.nufus, yaz: sayi, kaynak: 'TÜİK ADNKS' },
  { ad: '18–24 yaş nüfusu', ikon: 'kisi', deger: (x) => x.genc, yaz: sayi, kaynak: 'TÜİK ADNKS' },
  { ad: 'Kişi başı gelir (GSYH)', ikon: 'para', deger: (x) => x.gsyhKisi, yaz: (v) => `${sayi(v)} TL`, kaynak: 'TÜİK' },
  { ad: 'Gelişmişlik sırası (SEGE)', ikon: 'yildiz', deger: (x) => x.segeSira, yaz: (v) => (DIL === 'en' ? `#${sayi(v)}` : `${sayi(v)}.`), kucukOnde: true, kaynak: 'SEGE-2022' },
  { ad: 'Kira artışı (yıllık)', ikon: 'ev', deger: (x) => x.kiraArtis, yaz: (v) => (DIL === 'en' ? `${sayi(v)}%` : `%${sayi(v)}`), kaynak: 'TCMB EVDS' },
  { ad: 'Üniversite sayısı', ikon: 'okul', deger: (x) => x.universiteSayisi, yaz: sayi, kaynak: 'YÖK Atlas' },
  { ad: 'Kontenjan', ikon: 'koltuk', deger: (x) => x.kontenjan, yaz: sayi, kaynak: 'YÖK Atlas' },
  { ad: 'Yayın (bir yılda)', ikon: 'kitap', deger: (x) => x.yayin, yaz: sayi, kaynak: 'OpenAlex' },
];

/** 1000 gence (18–24) düşen kontenjan: şehirde okumak için yer bolluğu. */
// 18–24 yaş nüfusu bilinmiyorsa (0) oran hesaplanmaz.
const yerOrani = (x: IlProfili) => (x.genc > 0 ? (x.kontenjan / x.genc) * 1000 : 0);

/** /panel/il — bir ilin dış verileri, 81 il içindeki yeri ve üniversiteleri. */
// Harita motoru (three.js) düğmeye basılınca iner; sayfa açılırken indirilmez.
const SehirHaritasi = lazy(() => import('../../components/SehirHaritasi'));

export function IlPanosu() {
  const s = useSuzgecler();
  const [haritaAcik, setHaritaAcik] = useState(false);
  const { veri: iller, hata } = useVeri(ilProfilleriGetir, []);
  const plaka = s.il || 6;
  const il = iller?.find((x) => x.plaka === plaka) ?? null;

  const unis = useVeri(async () => {
    const us = (await universiteleriGetir()).filter((u) => u.il === plaka);
    const d = await Promise.all(us.map((u) => universiteDetayiGetir(u.id)));
    return d.filter((x): x is UniversiteDetay => !!x).sort((a, b) => b.kontenjan - a.kontenjan);
  }, [plaka]);

  const siralar = useMemo(() => {
    if (!iller) return new Map<string, number>();
    const m = new Map<string, number>();
    OLCULER.forEach((o) => {
      // Verisi olmayan (0) iller sıralamaya girmez; yoksa "81 il içinde 53." gibi yanıltıcı bir yer çıkar.
      const l = iller.filter((x) => o.deger(x) > 0).sort((a, b) => (o.kucukOnde ? o.deger(a) - o.deger(b) : o.deger(b) - o.deger(a)));
      m.set(o.ad, l.findIndex((x) => x.plaka === plaka) + 1); // veri yoksa 0
    });
    return m;
  }, [iller, plaka]);

  if (hata) return <SayfaHatasi />;

  const alfabetik = [...(iller ?? [])].sort((a, b) => a.ad.localeCompare(b.ad, 'tr'));

  return (
    <>
      <PanoBasligi
        baslik={il ? t('İl profili: {il}', { il: il.ad }) : t('İl profili')}
        aciklama={t('Nüfus, gelir, kira ve araştırma bir arada. Her sayının yanında 81 il içindeki yeri var.')}
      >
        <div className="f">
          <label htmlFor="p-il">{t('Şehir')}</label>
          <div className="selw">
            <select id="p-il" className="inp" value={plaka} onChange={(e) => s.ayarla({ il: e.target.value })}>
              {alfabetik.map((x) => (
                <option key={x.plaka} value={x.plaka}>
                  {x.ad}
                </option>
              ))}
            </select>
          </div>
        </div>
      </PanoBasligi>

      {!iller || !il ? (
        <PanoIskeleti />
      ) : (
        <>
          <section className="il-olculer" aria-label={t('{il} sayıları', { il: il.ad })}>
            {OLCULER.map((o) => {
              const sira = siralar.get(o.ad) ?? 0;
              const var_ = o.deger(il) > 0;
              const veriliIller = iller.filter((x) => o.deger(x) > 0);
              const orta = ortanca(veriliIller.map(o.deger));
              return (
                <div key={o.ad} className="kutucuk il-olcu">
                  <span className="kutucuk-ikon">
                    <Ikon ad={o.ikon} />
                  </span>
                  <b className="num">{var_ ? o.yaz(o.deger(il)) : t('Veri yok')}</b>
                  <span>{t(o.ad)}</span>
                  <small>
                    {var_ ? (
                      <span className={`il-sira${sira <= 10 ? ' il-sira-ilk' : ''}`}>
                        {veriliIller.length === 81 ? t('81 il içinde {n}.', { n: sira }) : t('{m} il içinde {n}.', { m: veriliIller.length, n: sira })}
                      </span>
                    ) : (
                      <span className="il-sira">{t('Bu il için veri yok')}</span>
                    )}
                    <span className="il-orta">{t('Türkiye ortancası: {v}', { v: o.yaz(orta) })}</span>
                  </small>
                </div>
              );
            })}
          </section>

          <div className="iki-sutun">
            <section className="kart" aria-labelledby="il-yer">
              <h2 id="il-yer">{t('Gençlere düşen kontenjan')}</h2>
              <p className="kart-alt">{t('Her 1.000 genç (18–24 yaş) için üniversitelerdeki yer. İlk 10 il ve seçtiğin il.')}</p>
              {iller.some((x) => x.genc > 0) ? (
                <YerGrafigi iller={iller} secili={il} />
              ) : (
                <p className="kart-alt">{t('18–24 yaş nüfusu henüz veritabanında yok.')}</p>
              )}
            </section>
            <section className="kart" aria-labelledby="il-uni">
              <h2 id="il-uni">{t('{il} üniversiteleri', { il: il.ad })}</h2>
              <p className="kart-alt">{t('Kontenjanı en çok olandan başlayarak.')}</p>
              {!unis.veri ? (
                <div className="iskelet" style={{ height: 200 }} />
              ) : (
                <div className="tablo-kap">
                  <table className="tablo kucuk-tablo">
                    <thead>
                      <tr>
                        <th scope="col">{t('Üniversite')}</th>
                        <th scope="col" className="sag">
                          {t('Kontenjan')}
                        </th>
                        <th scope="col" className="sag">
                          {t('Yayın')}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {unis.veri.slice(0, 8).map((u) => (
                        <tr key={u.id}>
                          <td>
                            <Link to={`/universite/${u.id}`}>
                              <b>{u.ad}</b>
                            </Link>
                            <small className="tur">
                              {t(u.tur)} · {t('{n} program', { n: sayi(u.programSayisi) })}
                            </small>
                          </td>
                          <td className="sag num">{sayi(u.kontenjan)}</td>
                          <td className="sag num">{u.yayin ? sayi(u.yayin) : '–'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {unis.veri.length > 8 && (
                    <p className="kart-alt">{t('ve {n} üniversite daha', { n: unis.veri.length - 8 })}</p>
                  )}
                </div>
              )}
            </section>
          </div>

          <div className="eylemler">
            <button type="button" className="btn alt" aria-expanded={haritaAcik} aria-controls="il-harita" onClick={() => setHaritaAcik((x) => !x)}>
              <Ikon ad="harita" /> {haritaAcik ? t('Haritayı kapat') : t('{il} haritasında gör', { il: il.ad })}
            </button>
            <Link className="btn alt" to={`/ara?il=${il.plaka}`}>
              <Ikon ad="ara" /> {t('{il} programlarını ara', { il: il.ad })}
            </Link>
          </div>
          {haritaAcik && (
            <section className="kart" id="il-harita" aria-labelledby="il-harita-baslik">
              <div className="kart-bas">
                <h2 id="il-harita-baslik">{t('{il} haritası', { il: il.ad })}</h2>
                <Link className="btn alt" to={`/#il-${il.plaka}`}>
                  <Ikon ad="harita" /> {t('Tüm haritayı ayrıntılı incele')}
                </Link>
              </div>
              <p className="kart-alt">{t('Şehirdeki üniversiteler. Bir iğneye basınca üniversitenin sayfası açılır.')}</p>
              <Suspense fallback={<div className="iskelet" style={{ height: 320 }} />}>
                <SehirHaritasi plaka={il.plaka} />
              </Suspense>
            </section>
          )}
          <p className="kaynak">
            {t('Kaynak: TÜİK (nüfus, il GSYH), SEGE-2022, TCMB EVDS (kira endeksi, bölge düzeyi), OpenAlex, YÖK Atlas.')}{ORNEK_MOD || iller?.some((x) => x.ornek) ? ' ' + t('Dış veriler şimdilik örnektir.') : ''}
          </p>
        </>
      )}
    </>
  );
}

function YerGrafigi({ iller, secili }: { iller: IlProfili[]; secili: IlProfili }) {
  const r = useRenkler();
  const satirlar = useMemo(() => {
    const sirali = [...iller].sort((a, b) => yerOrani(b) - yerOrani(a));
    const ilk = sirali.slice(0, 10);
    const sira = sirali.findIndex((x) => x.plaka === secili.plaka) + 1;
    const l = ilk.map((x, i) => ({ ad: `${i + 1}. ${x.ad}`, deger: yerOrani(x), secili: x.plaka === secili.plaka }));
    if (sira > 10) l.push({ ad: `${sira}. ${secili.ad}`, deger: yerOrani(secili), secili: true });
    return l;
  }, [iller, secili]);

  const ayarlar = useMemo(
    () => ({
      ...temelAyarlar(r),
      tooltip: { ...(temelAyarlar(r).tooltip as object), valueFormatter: (v: number) => sayi(Math.round(v)) },
      grid: { left: 8, right: 48, top: 8, bottom: 8, containLabel: true },
      xAxis: { type: 'value', ...eksenStili(r), axisLabel: { ...eksenStili(r).axisLabel, formatter: (v: number) => sayi(v) } },
      yAxis: {
        type: 'category',
        inverse: true,
        data: satirlar.map((x) => x.ad),
        ...eksenStili(r),
        axisLabel: {
          ...eksenStili(r).axisLabel,
          formatter: (v: string) => (satirlar.find((x) => x.ad === v)?.secili ? `{b|${v}}` : v),
          rich: { b: { color: r.ink, fontWeight: 700, fontSize: 13, fontFamily: r.font } },
        },
        splitLine: { show: false },
      },
      series: [
        {
          name: t('1.000 gence düşen yer'),
          type: 'bar',
          barMaxWidth: 20,
          data: satirlar.map((x) => ({ value: Math.round(x.deger), itemStyle: { color: x.secili ? r.blue : r.r2, borderRadius: [0, 4, 4, 0] } })),
          label: { show: true, position: 'right', color: r.ink, fontWeight: 700, formatter: (o: { value: number }) => sayi(o.value) },
        },
      ],
    }),
    [satirlar, r],
  );
  return (
    <Grafik
      ayarlar={ayarlar}
      yukseklik={Math.max(220, satirlar.length * 30 + 30)}
      etiket={satirlar.map((x) => `${x.ad}: ${sayi(Math.round(x.deger))}`).join(', ')}
    />
  );
}
