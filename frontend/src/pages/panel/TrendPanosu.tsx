import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { DegisimRozeti } from '../../components/DegisimListesi';
import { SayfaHatasi } from '../../components/Durum';
import { eksenStili, Grafik, temelAyarlar, useRenkler } from '../../components/Grafik';
import { Kutucuk } from '../../components/Kutucuk';
import { Radar } from '../../components/Radar';
import { YILLAR } from '../../data/sabitler';
import type { ProgramOzet, YilVerisi } from '../../data/tipler';
import { sayi, t, isim } from '../../i18n';
import {
  IlSecici,
  isaretliYuzde,
  ortanca,
  PanoBasligi,
  PanoIskeleti,
  PuanTuruSecici,
  suz,
  TurSecici,
  usePanoVerisi,
  useSuzgecler,
  yuzde,
} from './ortak';
import { degisimOrani, siraFarki } from '../../lib/sira';
import { kaynakYazisi } from '../../lib/kaynak';

interface YilOzeti {
  yil: number;
  /** O yıl hiçbir programın taban sırası yoksa null (0 sayılmaz) */
  ortancaSira: number | null;
  /** Bilinen kontenjanların toplamı; o yıl hiç bilinmiyorsa null (YÖK Atlas geçmiş kontenjanı vermiyor) */
  kontenjan: number | null;
  yerlesen: number;
}

/** /taban-siralar (herkese açık) — seçilen bölüm, şehir ve türde dört yılın taban sırası ve kontenjanı. */
export function TrendPanosu() {
  const { veri, hata } = usePanoVerisi();
  const s = useSuzgecler();
  const [hepsi, setHepsi] = useState(false);

  const bolumler = useMemo(
    () => [...new Set((veri?.programlar ?? []).map((x) => x.ad))].sort((a, b) => t(a).localeCompare(t(b), 'tr')),
    [veri],
  );

  const secili = useMemo(() => (veri ? suz(veri.programlar, s) : []), [veri, s.pt, s.tur, s.il, s.bolum]); // eslint-disable-line react-hooks/exhaustive-deps

  const yillik: YilOzeti[] = useMemo(() => {
    if (!veri) return [];
    return YILLAR.map((yil) => {
      const siralar: number[] = [];
      let kontenjan: number | null = null;
      let yerlesen = 0;
      secili.forEach((p) => {
        // Yıllar sırayla değil, yıla göre bulunur: gerçek veride bazı programların bazı yılları yok.
        const y = veri.yillar.get(p.id)?.find((v) => v.yil === yil);
        if (!y) return;
        if (y.tabanSira !== null) siralar.push(y.tabanSira);
        if (y.kontenjan !== null) {
          kontenjan = (kontenjan ?? 0) + y.kontenjan;
          yerlesen += Math.min(y.yerlesen, y.kontenjan);
        } else yerlesen += y.yerlesen;
      });
      return { yil, ortancaSira: siralar.length ? ortanca(siralar) : null, kontenjan, yerlesen };
    });
  }, [veri, secili]);

  if (hata) return <SayfaHatasi />;

  const ilk = yillik[0];
  const son = yillik[yillik.length - 1];
  // Sıra için sırası olan ilk ve son yıl (bir yıl tümüyle boşsa atlanır)
  const sirali = yillik.filter((y): y is YilOzeti & { ortancaSira: number } => y.ortancaSira !== null);
  const siraIlk = sirali[0];
  const siraSon = sirali[sirali.length - 1];
  const siraDegisim = siraIlk && siraSon && siraIlk.ortancaSira ? (siraSon.ortancaSira - siraIlk.ortancaSira) / siraIlk.ortancaSira : 0;
  const kontDegisim = degisimOrani(ilk?.kontenjan, son?.kontenjan);
  const tablo = [...secili].sort((a, b) => siraFarki(a.tabanSira, b.tabanSira));
  const gorunen = hepsi ? tablo : tablo.slice(0, 15);

  return (
    <>
      <PanoBasligi baslik={t('Dört yılın trendi')} aciklama={t('Bir bölüm seç; taban sıranın ve kontenjanın dört yılda nasıl değiştiğini gör.')} />

      <div className="filtreler">
        <div className="f">
          <label htmlFor="p-bolum">{t('Bölüm')}</label>
          <div className="selw genis">
            <select id="p-bolum" className="inp" value={s.bolum} onChange={(e) => s.ayarla({ b: e.target.value })}>
              <option value="">{t('Tüm bölümler')}</option>
              {bolumler.map((b) => (
                <option key={b} value={b}>
                  {t(b)}
                </option>
              ))}
            </select>
          </div>
        </div>
        {!s.bolum && <PuanTuruSecici deger={s.pt} degistir={(v) => s.ayarla({ pt: v })} />}
        <TurSecici deger={s.tur} degistir={(v) => s.ayarla({ tur: v })} />
        <IlSecici deger={s.il} degistir={(v) => s.ayarla({ il: v })} programlar={veri?.programlar ?? []} />
      </div>

      {!veri ? (
        <PanoIskeleti />
      ) : secili.length === 0 ? (
        <p className="kart liste-bos">{t('Bu süzgeçlerle program yok.')}</p>
      ) : (
        <>
          <section className="kutucuklar dort" aria-label={t('Özet')}>
            <Kutucuk ikon="kitap" deger={sayi(secili.length)} etiket={t('program')} />
            <Kutucuk
              ikon="grafik"
              deger={siraSon ? sayi(siraSon.ortancaSira) : '–'}
              etiket={t('ortanca taban sıra ({y})', { y: siraSon?.yil ?? son.yil })}
              not={siraIlk && siraSon && siraIlk !== siraSon ? t('{y} yılından bu yana {d}', { y: siraIlk.yil, d: isaretliYuzde(siraDegisim) }) : undefined}
            />
            <Kutucuk
              ikon="koltuk"
              deger={sayi(son.kontenjan)}
              etiket={t('toplam kontenjan ({y})', { y: son.yil })}
              not={kontDegisim === null ? t('geçmiş yılların kontenjanı henüz yok') : t('2023’ten bu yana {d}', { d: isaretliYuzde(kontDegisim) })}
            />
            <Kutucuk ikon="kisiler" deger={son.kontenjan ? yuzde(Math.min(1, son.yerlesen / son.kontenjan)) : '–'} etiket={t('doluluk ({y})', { y: son.yil })} />
          </section>

          <div className="iki-sutun">
            <section className="kart" aria-labelledby="tr-sira">
              <h2 id="tr-sira">{t('Ortanca taban sıra')}</h2>
              <p className="kart-alt">{t('Seçili programların ortadaki değeri. Sayı küçülürse girmek zorlaşmış demektir.')}</p>
              <SiraCizgisi yillik={yillik} />
            </section>
            <section className="kart" aria-labelledby="tr-kont">
              <h2 id="tr-kont">{t('Kontenjan ve yerleşen')}</h2>
              <p className="kart-alt">{t('Çerçeve kontenjanı, dolu çubuk yerleşen öğrenciyi gösterir.')}</p>
              <KontenjanCubuklari yillik={yillik} />
            </section>
          </div>

          <Radar programlar={secili} yillar={veri.yillar} />

          <section className="kart" aria-labelledby="tr-tablo">
            <h2 id="tr-tablo">{t('Programlar yıl yıl')}</h2>
            <p className="kart-alt">{t('Taban sıra, en zor girilenden başlayarak.')}</p>
            <YilTablosu programlar={gorunen} yillar={veri.yillar} />
            {!hepsi && tablo.length > 15 && (
              <div className="daha">
                <button type="button" className="btn alt" onClick={() => setHepsi(true)}>
                  {t('Hepsini göster ({n})', { n: sayi(tablo.length) })}
                </button>
              </div>
            )}
          </section>
          <p className="kaynak">{kaynakYazisi('YÖK Atlas')}</p>
        </>
      )}
    </>
  );
}

function SiraCizgisi({ yillik }: { yillik: YilOzeti[] }) {
  const r = useRenkler();
  const ayarlar = useMemo(() => {
    const d = yillik.map((y) => y.ortancaSira).filter((v): v is number => v !== null);
    const enAz = Math.min(...d);
    const enCok = Math.max(...d);
    const aralik = Math.max(enCok - enAz, enCok * 0.15);
    const eksen = { min: Math.max(0, Math.floor(enAz - aralik * 0.4)), max: Math.ceil(enCok + aralik * 0.4) };
    return {
      ...temelAyarlar(r),
      tooltip: { ...(temelAyarlar(r).tooltip as object), axisPointer: { type: 'line', lineStyle: { color: r.line } }, valueFormatter: (v: number) => sayi(v) },
      xAxis: { type: 'category', data: yillik.map((y) => String(y.yil)), boundaryGap: false, ...eksenStili(r), splitLine: { show: false } },
      // Küçük değişimler uçurum gibi görünmesin: eksen en az değerin ±%15'i kadar açılır.
      yAxis: { type: 'value', ...eksen, ...eksenStili(r), axisLabel: { ...eksenStili(r).axisLabel, formatter: (v: number) => sayi(v) } },
      grid: { left: 8, right: 36, top: 36, bottom: 8, containLabel: true },
      series: [
        {
          name: t('Ortanca taban sıra'),
          type: 'line',
          data: yillik.map((y) => y.ortancaSira),
          connectNulls: true,
          lineStyle: { width: 2, color: r.blue },
          itemStyle: { color: r.blue, borderColor: r.card, borderWidth: 2 },
          symbolSize: 10,
          label: { show: true, position: 'top', color: r.ink, fontWeight: 700, formatter: (o: { value: number }) => sayi(o.value) },
          areaStyle: { color: r.blueSoft, opacity: 0.5 },
        },
      ],
    };
  }, [yillik, r]);
  return <Grafik ayarlar={ayarlar} yukseklik={280} etiket={t('Ortanca taban sıra: {v}', { v: yillik.map((y) => `${y.yil} ${y.ortancaSira === null ? '–' : sayi(y.ortancaSira)}`).join(', ') })} />;
}

function KontenjanCubuklari({ yillik }: { yillik: YilOzeti[] }) {
  const r = useRenkler();
  const ayarlar = useMemo(
    () => ({
      ...temelAyarlar(r),
      tooltip: { ...(temelAyarlar(r).tooltip as object), valueFormatter: (v: number) => sayi(v) },
      legend: { top: 0, left: 0, textStyle: { color: r.ink, fontSize: 13 }, itemWidth: 16, itemHeight: 12 },
      xAxis: { type: 'category', data: yillik.map((y) => String(y.yil)), ...eksenStili(r), splitLine: { show: false } },
      yAxis: { type: 'value', ...eksenStili(r), axisLabel: { ...eksenStili(r).axisLabel, formatter: (v: number) => sayi(v) } },
      series: [
        {
          name: t('Kontenjan'),
          type: 'bar',
          barMaxWidth: 56,
          barGap: '-100%',
          z: 1,
          data: yillik.map((y) => y.kontenjan),
          itemStyle: { color: 'transparent', borderColor: r.blue, borderWidth: 2, borderRadius: [4, 4, 0, 0] },
        },
        {
          name: t('Yerleşen'),
          type: 'bar',
          barMaxWidth: 56,
          z: 2,
          data: yillik.map((y) => y.yerlesen),
          itemStyle: { color: r.blue, borderRadius: [4, 4, 0, 0], borderColor: r.card, borderWidth: 2 },
        },
      ],
    }),
    [yillik, r],
  );
  return <Grafik ayarlar={ayarlar} yukseklik={280} etiket={t('Kontenjan ve yerleşen')} />;
}

function YilTablosu({ programlar, yillar }: { programlar: ProgramOzet[]; yillar: Map<number, YilVerisi[]> }) {
  return (
    <div className="tablo-kap">
      <table className="tablo kucuk-tablo">
        <thead>
          <tr>
            <th scope="col">{t('Program')}</th>
            {YILLAR.map((y) => (
              <th key={y} scope="col" className="sag">
                {y}
              </th>
            ))}
            <th scope="col" className="sag">
              {t('Değişim')}
            </th>
          </tr>
        </thead>
        <tbody>
          {programlar.map((p) => {
            const y = yillar.get(p.id) ?? [];
            const a = y[0]?.tabanSira;
            const b = y[y.length - 1]?.tabanSira;
            const d = a && b ? (b - a) / a : 0;
            return (
              <tr key={p.id}>
                <td>
                  <Link to={`/program/${p.id}`}>
                    <b>{isim(p.ad)}</b>
                  </Link>
                  <small className="tur">
                    {p.universiteKisa} · {p.ilAd}
                  </small>
                </td>
                {YILLAR.map((yil, i) => (
                  <td key={yil} className={`sag num${i === YILLAR.length - 1 ? ' guclu' : ''}`}>
                    {sayi(y.find((v) => v.yil === yil)?.tabanSira)}
                  </td>
                ))}
                <td className="sag num">
                  <DegisimRozeti oran={d} kucuk />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
