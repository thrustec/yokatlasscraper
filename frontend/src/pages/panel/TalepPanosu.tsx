import { useMemo } from 'react';
import { Link } from 'react-router';
import { degisimSatiri, DegisimListesi } from '../../components/DegisimListesi';
import { SayfaHatasi } from '../../components/Durum';
import { eksenStili, Grafik, temelAyarlar, useRenkler } from '../../components/Grafik';
import { Kutucuk } from '../../components/Kutucuk';
import type { ProgramOzet } from '../../data/tipler';
import { sayi, t, isim } from '../../i18n';
import { IlSecici, isaretliYuzde, PanoBasligi, PanoIskeleti, PuanTuruSecici, suz, TurSecici, usePanoVerisi, useSuzgecler, yuzde } from './ortak';
import { kaynakYazisi } from '../../lib/kaynak';

/** Doluluk dilimleri: en doludan en boşa. */
const DILIMLER = [
  { ad: 'Tamamı doldu', alt: 1, ust: Infinity },
  { ad: '%90–99 doldu', alt: 0.9, ust: 1 },
  { ad: '%75–89 doldu', alt: 0.75, ust: 0.9 },
  { ad: '%50–74 doldu', alt: 0.5, ust: 0.75 },
  { ad: 'Yarısından azı doldu', alt: -Infinity, ust: 0.5 },
];

/** Kontenjanı her yıl dolmayan program (şartname §12.7, §32 "Demand"). */
interface SurekliBos {
  p: ProgramOzet;
  /** Kontenjanı ve yerleşeni bilinen yıl sayısı */
  yil: number;
  /** Bu yılların hepsinde boş kalan yer toplamı */
  bos: number;
}

/** Bir üniversitenin ilk ve son yıldaki toplam kontenjanı (yalnız iki yılda da kontenjanı bilinen programlar). */
interface KontenjanArtisi {
  id: number;
  ad: string;
  ilk: number;
  son: number;
  ilkYil: number;
  sonYil: number;
  oran: number;
}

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

    // Geçmiş kontenjan (ÖSYM) varsa: her yıl dolmayan programlar ve kontenjanı en çok artan üniversiteler.
    // Bir yıl, kontenjanı bilinen ve yerleşme verisi olan (taban sırası ya da yerleşen) yıl sayılır.
    const surekliBos: SurekliBos[] = [];
    const uniler = new Map<number, KontenjanArtisi>();
    let ilkYil = Infinity;
    let sonYil = -Infinity;
    for (const p of secili) {
      const yl = (veri.yillar.get(p.id) ?? []).filter((y) => y.kontenjan !== null && (y.tabanSira !== null || y.yerlesen > 0));
      if (yl.length >= 3 && yl.every((y) => y.yerlesen < (y.kontenjan as number))) {
        surekliBos.push({ p, yil: yl.length, bos: yl.reduce((a, y) => a + ((y.kontenjan as number) - y.yerlesen), 0) });
      }
      const kont = (veri.yillar.get(p.id) ?? []).filter((y) => y.kontenjan !== null);
      if (kont.length < 2) continue;
      const a = kont[0];
      const b = kont[kont.length - 1];
      ilkYil = Math.min(ilkYil, a.yil);
      sonYil = Math.max(sonYil, b.yil);
      const u = uniler.get(p.universiteId) ?? { id: p.universiteId, ad: p.universiteKisa, ilk: 0, son: 0, ilkYil: a.yil, sonYil: b.yil, oran: 0 };
      u.ilk += a.kontenjan as number;
      u.son += b.kontenjan as number;
      uniler.set(p.universiteId, u);
    }
    surekliBos.sort((a, b) => b.yil - a.yil || b.bos - a.bos);
    // Küçük kontenjanlı okullarda yüzde yanıltıcı olmasın diye en az 100 kişilik başlangıç aranır.
    const artis = [...uniler.values()]
      .filter((u) => u.ilk >= 100 && u.son > u.ilk)
      .map((u) => ({ ...u, oran: (u.son - u.ilk) / u.ilk }))
      .sort((a, b) => b.oran - a.oran);
    return {
      secili,
      artan: degisim.filter((x) => x.oran < -0.03),
      azalan: degisim.filter((x) => x.oran > 0.03).reverse(),
      doluluk,
      dilimler,
      bosToplam: doluluk.reduce((a, x) => a + x.bos, 0),
      bosKalan: doluluk.filter((x) => x.bos > 0).length,
      surekliBos,
      artis,
      gecmisVar: uniler.size > 0,
      ilkYil,
      sonYil,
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

          {sonuc.gecmisVar && (
            <div className="iki-sutun">
              <section className="kart" aria-labelledby="tl-surekli">
                <h2 id="tl-surekli">{t('Kontenjanını hiç dolduramayanlar')}</h2>
                <p className="kart-alt">{t('Verisi olan her yılda yerleri boş kalan programlar (en az 3 yıl).')}</p>
                <SurekliBosListesi satirlar={sonuc.surekliBos.slice(0, 6)} toplam={sonuc.surekliBos.length} />
              </section>
              <section className="kart" aria-labelledby="tl-artis">
                <h2 id="tl-artis">{t('Kontenjanını en çok artıran üniversiteler')}</h2>
                <p className="kart-alt">{t('{a} ile {b} arasında, iki yılda da kontenjanı bilinen programların toplamı.', { a: sonuc.ilkYil, b: sonuc.sonYil })}</p>
                <ArtisListesi satirlar={sonuc.artis.slice(0, 8)} />
              </section>
            </div>
          )}
          <p className="kaynak">{kaynakYazisi(sonuc.gecmisVar ? 'YÖK Atlas, ÖSYM' : 'YÖK Atlas')}</p>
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
            {isim(d.p.ad)}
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

function SurekliBosListesi({ satirlar, toplam }: { satirlar: SurekliBos[]; toplam: number }) {
  if (!satirlar.length) return <p className="liste-bos">{t('Her yıl boş kalan program yok.')}</p>;
  const enCokBos = Math.max(...satirlar.map((d) => d.bos));
  return (
    <>
      <ul className="doluluk-liste bos-liste">
        {satirlar.map((d) => (
          <li key={d.p.id}>
            <Link className="dl-ad" to={`/program/${d.p.id}`}>
              {isim(d.p.ad)}
              <small>
                {d.p.universiteKisa} · {d.p.ilAd}
              </small>
            </Link>
            <span className="dl-cubuk" aria-hidden="true">
              <i style={{ width: yuzde(d.bos / Math.max(1, enCokBos)) }} />
            </span>
            <span className="dl-oran num">{t('{n}/{n} yıl', { n: d.yil })}</span>
            <small>{t('Bu yıllarda toplam {b} yer boş kaldı.', { b: sayi(d.bos) })}</small>
          </li>
        ))}
      </ul>
      <p className="bos-yer">
        <b className="num">{sayi(toplam)}</b>
        <span>{t('program her yıl boş yerle kapandı')}</span>
      </p>
    </>
  );
}

function ArtisListesi({ satirlar }: { satirlar: KontenjanArtisi[] }) {
  if (!satirlar.length) return <p className="liste-bos">{t('Kontenjanı artan üniversite yok.')}</p>;
  const enCok = Math.max(...satirlar.map((u) => u.oran));
  return (
    <ul className="doluluk-liste bos-liste">
      {satirlar.map((u) => (
        <li key={u.id}>
          <Link className="dl-ad" to={`/universite/${u.id}`}>
            {u.ad}
          </Link>
          <span className="dl-cubuk" aria-hidden="true">
            <i style={{ width: yuzde(u.oran / Math.max(0.01, enCok)) }} />
          </span>
          <span className="dl-oran num">{isaretliYuzde(u.oran)}</span>
          <small>{t('{a} kişiden {b} kişiye', { a: sayi(u.ilk), b: sayi(u.son) })}</small>
        </li>
      ))}
    </ul>
  );
}
