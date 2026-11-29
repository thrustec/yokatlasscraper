import { useMemo } from 'react';
import { Link } from 'react-router';
import { degisimSatiri, DegisimListesi } from '../../components/DegisimListesi';
import { SayfaHatasi } from '../../components/Durum';
import { eksenStili, Grafik, temelAyarlar, useRenkler } from '../../components/Grafik';
import { Kutucuk } from '../../components/Kutucuk';
import type { ProgramOzet } from '../../data/tipler';
import { sayi, t } from '../../i18n';
import { IlSecici, PanoBasligi, PanoIskeleti, PuanTuruSecici, suz, TurSecici, usePanoVerisi, useSuzgecler, yuzde } from './ortak';
import { kaynakYazisi } from '../../lib/kaynak';

/** Doluluk dilimleri: en doludan en boşa. */
const DILIMLER = [
  { ad: 'Tamamı doldu', alt: 1, ust: Infinity },
  { ad: '%90–99 doldu', alt: 0.9, ust: 1 },
  { ad: '%75–89 doldu', alt: 0.75, ust: 0.9 },
  { ad: '%50–74 doldu', alt: 0.5, ust: 0.75 },
  { ad: 'Yarısından azı doldu', alt: -Infinity, ust: 0.5 },
];

interface Doluluk {
  p: ProgramOzet;
  kontenjan: number;
  yerlesen: number;
  bos: number;
  oran: number;
}

/** /panel/talep — talebi artan/azalan programlar ve boş kalan kontenjan. */
export function TalepPanosu() {
  const { veri, hata } = usePanoVerisi();
  const s = useSuzgecler();

  const sonuc = useMemo(() => {
    if (!veri) return null;
    const secili = suz(veri.programlar, s);
    const degisim = secili.map((p) => degisimSatiri(p, veri.yillar.get(p.id))).sort((a, b) => a.oran - b.oran);
    const doluluk: Doluluk[] = secili
      .map((p) => {
        const y = veri.yillar.get(p.id);
        const son = y?.[y.length - 1];
        const kontenjan = son?.kontenjan ?? p.kontenjan;
        const yerlesen = Math.min(son?.yerlesen ?? 0, kontenjan);
        return { p, kontenjan, yerlesen, bos: kontenjan - yerlesen, oran: yerlesen / Math.max(1, kontenjan) };
      })
      .sort((a, b) => b.bos - a.bos || a.oran - b.oran);
    const dilimler = DILIMLER.map((d) => ({ ...d, sayi: doluluk.filter((x) => x.oran >= d.alt && x.oran < d.ust).length }));
    return {
      secili,
      artan: degisim.filter((x) => x.oran < -0.03),
      azalan: degisim.filter((x) => x.oran > 0.03).reverse(),
      doluluk,
      dilimler,
      bosToplam: doluluk.reduce((a, x) => a + x.bos, 0),
      bosKalan: doluluk.filter((x) => x.bos > 0).length,
    };
  }, [veri, s.pt, s.tur, s.il]); // eslint-disable-line react-hooks/exhaustive-deps

  if (hata) return <SayfaHatasi />;

  return (
    <>
      <PanoBasligi baslik={t('Talep değişimi')} aciklama={t('Hangi programlara talep arttı, hangilerinde yer boş kaldı?')} />

      <div className="filtreler">
        <PuanTuruSecici deger={s.pt} degistir={(v) => s.ayarla({ pt: v })} />
        <TurSecici deger={s.tur} degistir={(v) => s.ayarla({ tur: v })} />
        <IlSecici deger={s.il} degistir={(v) => s.ayarla({ il: v })} programlar={veri?.programlar ?? []} />
      </div>

      {!sonuc ? (
        <PanoIskeleti />
      ) : sonuc.secili.length === 0 ? (
        <p className="kart liste-bos">{t('Bu süzgeçlerle program yok.')}</p>
      ) : (
        <>
          <section className="kutucuklar dort" aria-label={t('Özet')}>
            <Kutucuk ikon="grafik" deger={sayi(sonuc.artan.length)} etiket={t('programda talep arttı')} not={t('4 yılda taban sıra %3’ten fazla küçüldü')} />
            <Kutucuk ikon="grafik" deger={sayi(sonuc.azalan.length)} etiket={t('programda talep azaldı')} not={t('4 yılda taban sıra %3’ten fazla büyüdü')} />
            <Kutucuk ikon="bos" deger={sayi(sonuc.bosKalan)} etiket={t('programda yer boş kaldı')} not={t('{n} programın içinde', { n: sayi(sonuc.secili.length) })} />
            <Kutucuk ikon="koltuk" deger={sayi(sonuc.bosToplam)} etiket={t('boş kalan yer')} />
          </section>

          <div className="iki-sutun">
            <section className="kart" aria-labelledby="tl-artan">
              <h2 id="tl-artan">{t('Talebi en çok artanlar')}</h2>
              <p className="kart-alt">{t('2023’ten bu yana taban sırası en çok küçülen programlar.')}</p>
              <DegisimListesi satirlar={sonuc.artan.slice(0, 8)} okulGoster />
            </section>
            <section className="kart" aria-labelledby="tl-azalan">
              <h2 id="tl-azalan">{t('Talebi en çok azalanlar')}</h2>
              <p className="kart-alt">{t('2023’ten bu yana taban sırası en çok büyüyen programlar.')}</p>
              <DegisimListesi satirlar={sonuc.azalan.slice(0, 8)} okulGoster />
            </section>
          </div>

          <div className="iki-sutun">
            <section className="kart" aria-labelledby="tl-dilim">
              <h2 id="tl-dilim">{t('Programlar ne kadar doldu?')}</h2>
              <p className="kart-alt">{t('Bu yıl yerleşen öğrencinin kontenjana oranı.')}</p>
              <DolulukDilimleri dilimler={sonuc.dilimler} />
              <p className="bos-yer">
                <b className="num">{yuzde(sonuc.dilimler[0].sayi / Math.max(1, sonuc.secili.length))}</b>
                <span>{t('programın kontenjanı tamamen doldu')}</span>
              </p>
            </section>
            <section className="kart" aria-labelledby="tl-bos">
              <h2 id="tl-bos">{t('En çok yeri boş kalanlar')}</h2>
              <p className="kart-alt">{t('Bu yıl dolmayan kontenjanı en fazla olan programlar.')}</p>
              <BosListesi satirlar={sonuc.doluluk.filter((x) => x.bos > 0).slice(0, 6)} />
            </section>
          </div>
          <p className="kaynak">{kaynakYazisi('YÖK Atlas')}</p>
        </>
      )}
    </>
  );
}

function DolulukDilimleri({ dilimler }: { dilimler: { ad: string; sayi: number }[] }) {
  const r = useRenkler();
  const ayarlar = useMemo(
    () => ({
      ...temelAyarlar(r),
      tooltip: { ...(temelAyarlar(r).tooltip as object), valueFormatter: (v: number) => t('{n} program', { n: sayi(v) }) },
      grid: { left: 8, right: 56, top: 8, bottom: 8, containLabel: true },
      // Her çubuğun sayısı yanında yazıyor; eksen sayıları kalabalık etmesin.
      xAxis: { type: 'value', ...eksenStili(r), axisLabel: { show: false } },
      yAxis: { type: 'category', inverse: true, data: dilimler.map((d) => t(d.ad)), ...eksenStili(r), splitLine: { show: false } },
      series: [
        {
          name: t('Program'),
          type: 'bar',
          barMaxWidth: 28,
          data: dilimler.map((d) => d.sayi),
          itemStyle: { color: r.blue, borderRadius: [0, 4, 4, 0] },
          label: { show: true, position: 'right', color: r.ink, fontWeight: 700, formatter: (o: { value: number }) => sayi(o.value) },
        },
      ],
    }),
    [dilimler, r],
  );
  return (
    <Grafik
      ayarlar={ayarlar}
      yukseklik={300}
      etiket={dilimler.map((d) => `${t(d.ad)}: ${t('{n} program', { n: sayi(d.sayi) })}`).join(', ')}
    />
  );
}

function BosListesi({ satirlar }: { satirlar: Doluluk[] }) {
  if (!satirlar.length) return <p className="liste-bos">{t('Boş kalan yer yok.')}</p>;
  return (
    <ul className="doluluk-liste bos-liste">
      {satirlar.map((d) => (
        <li key={d.p.id}>
          <Link className="dl-ad" to={`/program/${d.p.id}`}>
            {t(d.p.ad)}
            <small>
              {d.p.universiteKisa} · {d.p.ilAd}
            </small>
          </Link>
          <span className="dl-cubuk" aria-hidden="true">
            <i style={{ width: yuzde(d.oran) }} />
          </span>
          <span className="dl-oran num">{yuzde(d.oran)}</span>
          <small>{t('{b} yer boş ({y} / {k} doldu)', { b: sayi(d.bos), y: sayi(d.yerlesen), k: sayi(d.kontenjan) })}</small>
        </li>
      ))}
    </ul>
  );
}
