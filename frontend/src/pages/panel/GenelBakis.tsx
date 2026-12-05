import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useOturum } from '../../auth/OturumContext';
import { eksenStili, Grafik, temelAyarlar, useRenkler } from '../../components/Grafik';
import { Ikon } from '../../components/Ikon';
import { Kutucuk } from '../../components/Kutucuk';
import type { ProgramOzet, UniTuru, YilVerisi } from '../../data/tipler';
import { sayi, t, isim } from '../../i18n';
import { kaynakYazisi } from '../../lib/kaynak';
import { degisimOrani, doluSayilar } from '../../lib/sira';
import { siraOzeti } from '../../lib/icgoruler';
import { PANOLAR } from './panolar';
import { ortanca, PanoBasligi, usePanoVerisi, yuzde } from './ortak';

type Olcu = 'program' | 'kontenjan' | 'universite';

interface Toplam {
  universite: number;
  program: number;
  kontenjan: number;
  yerlesen: number;
  bosProgram: number;
  orta: number | null;
}

function topla(ps: ProgramOzet[], yillar: Map<number, YilVerisi[]>): Toplam {
  let kontenjan = 0;
  let yerlesen = 0;
  let bosProgram = 0;
  for (const p of ps) {
    const y = yillar.get(p.id);
    const son = y?.[y.length - 1];
    const k = son?.kontenjan ?? p.kontenjan;
    const yer = Math.min(son?.yerlesen ?? p.yerlesen, k);
    kontenjan += k;
    yerlesen += yer;
    if (yer < k) bosProgram++;
  }
  const tb = doluSayilar(ps.map((x) => x.tabanSira));
  return { universite: new Set(ps.map((x) => x.universiteId)).size, program: ps.length, kontenjan, yerlesen, bosProgram, orta: tb.length ? ortanca(tb) : null };
}


interface Oc {
  s: string;
  p: Record<string, string | number>;
  id?: number;
  dayanak: string;
}

/** "Bu yılın öne çıkanları": programların dört yıllık sayılarından kuralla üretilen birkaç cümle. */
function OneCikanlar({ programlar, yillar }: { programlar: ProgramOzet[]; yillar: Map<number, YilVerisi[]> }) {
  const liste = useMemo(() => {
    const sonuc: Oc[] = [];
    const ad = (p: ProgramOzet) => `${isim(p.ad)} (${p.universiteKisa})`;
    const hesap = programlar
      .filter((p) => p.kontenjan >= 20)
      .map((p) => ({ p, o: siraOzeti(yillar.get(p.id) ?? []) }))
      .filter((x) => x.o.sinif !== 'yetersiz');
    const zor = hesap.filter((x) => x.o.sinif === 'zorlasiyor').sort((a, b) => a.o.oran - b.o.oran)[0];
    if (zor) {
      sonuc.push({
        s: 'En çok zorlaşan program: {a}. Taban sırası {x} yılından {y} yılına {b}’den {c}’ye küçüldü; ilgi artıyor olabilir.',
        p: { a: ad(zor.p), x: zor.o.yillar[0], y: zor.o.yillar[zor.o.yillar.length - 1], b: sayi(zor.o.ilk), c: sayi(zor.o.son) },
        id: zor.p.id,
        dayanak: 'taban sıra',
      });
    }
    const kolay = hesap.filter((x) => x.o.sinif === 'kolaylasiyor').sort((a, b) => b.o.oran - a.o.oran)[0];
    if (kolay) {
      sonuc.push({
        s: 'En çok kolaylaşan program: {a}. Taban sırası {b}’den {c}’ye büyüdü; ilgi azalıyor olabilir.',
        p: { a: ad(kolay.p), b: sayi(kolay.o.ilk), c: sayi(kolay.o.son) },
        id: kolay.p.id,
        dayanak: 'taban sıra',
      });
    }
    let enIyi: { p: ProgramOzet; k0: number; k1: number; art: number } | null = null;
    let herYilBos = 0;
    for (const p of programlar) {
      const k = (yillar.get(p.id) ?? []).filter((y) => y.kontenjan);
      if (k.length < 3) continue;
      const orani = k.map((y) => Math.min(y.yerlesen, y.kontenjan as number) / (y.kontenjan as number));
      if (orani.every((o) => o < 0.95)) herYilBos++;
      const k0 = k[0].kontenjan as number;
      const k1 = k[k.length - 1].kontenjan as number;
      const art = (k1 - k0) / k0;
      if (k0 >= 10 && art >= 0.2 && orani.every((o) => o >= 0.98) && (!enIyi || art > enIyi.art)) enIyi = { p, k0, k1, art };
    }
    if (enIyi) {
      sonuc.push({
        s: 'Kontenjanı artıp yine de dolan program: {a}. Kontenjan {b}’den {c}’ye çıktı ve her yıl doldu; talep güçlü olabilir.',
        p: { a: ad(enIyi.p), b: sayi(enIyi.k0), c: sayi(enIyi.k1) },
        id: enIyi.p.id,
        dayanak: 'kontenjan ve yerleşen',
      });
    }
    if (herYilBos > 0) {
      sonuc.push({ s: '{n} programda kontenjan her yıl boş kaldı; bu programlara ilgi düşük olabilir.', p: { n: sayi(herYilBos) }, dayanak: 'kontenjan ve yerleşen' });
    }
    return sonuc;
  }, [programlar, yillar]);
  if (!liste.length) return null;
  return (
    <section className="kart" aria-labelledby="gb-oc">
      <h2 id="gb-oc">{t('Bu yılın öne çıkanları')}</h2>
      <p className="kart-alt">{t('Dört yıllık sayılardan kurallarla üretilen cümleler. Kesin neden söylemez.')}</p>
      <ul className="oc-liste">
        {liste.map((c, i) => (
          <li key={i}>
            {t(c.s, c.p)}
            {c.id && (
              <>
                {' '}
                <Link to={`/program/${c.id}`}>{t('Programa git')} →</Link>
              </>
            )}
            <small>{t('Dayanak: {d}', { d: t(c.dayanak) })}</small>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** /panel — Türkiye geneli özet (şartname §12.1), şehirlere ve üniversite türüne göre dağılım, pano kartları. */
export function GenelBakis() {
  const { kullanici } = useOturum();
  const { veri } = usePanoVerisi();
  const [olcu, setOlcu] = useState<Olcu>('program');

  const ozet = useMemo(() => {
    if (!veri) return null;
    const hepsi = topla(veri.programlar, veri.yillar);
    const turler = (['Devlet', 'Vakıf'] as UniTuru[]).map((tur) => ({ tur, ...topla(veri.programlar.filter((x) => x.tur === tur), veri.yillar) }));
    let artan = 0;
    veri.programlar.forEach((p) => {
      const y = veri.yillar.get(p.id);
      const d = y && y.length > 1 ? degisimOrani(y[0].tabanSira, y[y.length - 1].tabanSira) : null;
      if (d !== null && d < -0.03) artan++;
    });
    // Şehir başına devlet ve vakıf ayrı ayrı: program, kontenjan, üniversite.
    const iller = new Map<number, { ad: string; Devlet: Toplam; Vakıf: Toplam }>();
    const ilGrup = new Map<number, ProgramOzet[]>();
    veri.programlar.forEach((p) => ilGrup.set(p.il, [...(ilGrup.get(p.il) ?? []), p]));
    ilGrup.forEach((l, il) =>
      iller.set(il, {
        ad: l[0].ilAd,
        Devlet: topla(
          l.filter((x) => x.tur === 'Devlet'),
          veri.yillar,
        ),
        Vakıf: topla(
          l.filter((x) => x.tur === 'Vakıf'),
          veri.yillar,
        ),
      }),
    );
    return { hepsi, turler, artan: artan / Math.max(1, veri.programlar.length), iller: [...iller.values()], ilSayisi: iller.size };
  }, [veri]);

  return (
    <>
      <PanoBasligi baslik={t('Merhaba, {ad}!', { ad: kullanici?.username ?? '' })} aciklama={t('Türkiye geneli bu yıl. Daha fazlası için bir pano seç.')} />

      <section className="kutucuklar dort" aria-label={t('Türkiye geneli, bu yıl')}>
        <Kutucuk
          ikon="okul"
          deger={ozet ? sayi(ozet.hepsi.universite) : '…'}
          etiket={t('üniversite')}
          not={ozet ? t('{d} devlet, {v} vakıf', { d: sayi(ozet.turler[0].universite), v: sayi(ozet.turler[1].universite) }) : undefined}
        />
        <Kutucuk
          ikon="kitap"
          deger={ozet ? sayi(ozet.hepsi.program) : '…'}
          etiket={t('program')}
          not={ozet ? t('{n} şehirde', { n: sayi(ozet.ilSayisi) }) : undefined}
        />
        <Kutucuk
          ikon="koltuk"
          deger={ozet ? sayi(ozet.hepsi.kontenjan) : '…'}
          etiket={t('toplam kontenjan')}
          not={ozet ? t('{n} öğrenci yerleşti', { n: sayi(ozet.hepsi.yerlesen) }) : undefined}
        />
        <Kutucuk
          ikon="kisiler"
          deger={ozet ? yuzde(ozet.hepsi.yerlesen / Math.max(1, ozet.hepsi.kontenjan)) : '…'}
          etiket={t('ortalama doluluk')}
          not={ozet ? t('{n} kişilik yer boş kaldı', { n: sayi(ozet.hepsi.kontenjan - ozet.hepsi.yerlesen) }) : undefined}
        />
        <Kutucuk
          ikon="bos"
          deger={ozet ? sayi(ozet.hepsi.bosProgram) : '…'}
          etiket={t('programda boş yer kaldı')}
        />
        <Kutucuk ikon="grafik" deger={ozet ? yuzde(ozet.artan) : '…'} etiket={t('programda talep arttı (4 yıl)')} />
        <Kutucuk ikon="okul" deger={ozet ? sayi(ozet.turler[0].program) : '…'} etiket={t('devlet programı')} />
        <Kutucuk ikon="para" deger={ozet ? sayi(ozet.turler[1].program) : '…'} etiket={t('vakıf programı')} />
      </section>

      {veri && <OneCikanlar programlar={veri.programlar} yillar={veri.yillar} />}

      {ozet && (
        <div className="iki-sutun genis-sol">
          <section className="kart" aria-labelledby="gb-il">
            <div className="kart-bas">
              <h2 id="gb-il">{t('Şehirlere göre')}</h2>
              <div className="seg-kucuk" role="group" aria-label={t('Grafikte ne gösterilsin?')}>
                {(
                  [
                    ['program', 'Program'],
                    ['kontenjan', 'Kontenjan'],
                    ['universite', 'Üniversite'],
                  ] as [Olcu, string][]
                ).map(([k, ad]) => (
                  <button key={k} type="button" aria-pressed={olcu === k} onClick={() => setOlcu(k)}>
                    {t(ad)}
                  </button>
                ))}
              </div>
            </div>
            <p className="kart-alt">{t('En çok olan 15 şehir; devlet ve vakıf ayrı renkte.')}</p>
            <IlGrafigi iller={ozet.iller} olcu={olcu} />
          </section>
          <section className="kart" aria-labelledby="gb-tur">
            <h2 id="gb-tur">{t('Devlet ve vakıf')}</h2>
            <p className="kart-alt">{t('Üniversite türüne göre bu yılın sayıları.')}</p>
            <table className="tablo kucuk-tablo gb-tablo">
              <thead>
                <tr>
                  <th scope="col" className="gizli">
                    {t('Gösterge')}
                  </th>
                  <th scope="col" className="sag">
                    {t('Devlet')}
                  </th>
                  <th scope="col" className="sag">
                    {t('Vakıf')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {(
                  [
                    ['Üniversite', (x: Toplam) => sayi(x.universite)],
                    ['Program', (x: Toplam) => sayi(x.program)],
                    ['Kontenjan', (x: Toplam) => sayi(x.kontenjan)],
                    ['Yerleşen', (x: Toplam) => sayi(x.yerlesen)],
                    ['Doluluk', (x: Toplam) => yuzde(x.yerlesen / Math.max(1, x.kontenjan))],
                    ['Boş yer kalan program', (x: Toplam) => sayi(x.bosProgram)],
                    ['Ortanca taban sıra', (x: Toplam) => sayi(x.orta)],
                  ] as [string, (x: Toplam) => string][]
                ).map(([ad, f]) => (
                  <tr key={ad}>
                    <th scope="row">{t(ad)}</th>
                    <td className="sag num">{f(ozet.turler[0])}</td>
                    <td className="sag num">{f(ozet.turler[1])}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </div>
      )}

      <div className="panel-kartlar">
        {PANOLAR.map((p, i) => (
          <Link
            key={p.ad}
            to={p.yol.startsWith('/') ? p.yol : `/panel/${p.yol}`}
            className="panel-kart"
            style={{ ['--c' as string]: p.renk, ['--i' as string]: i }}
          >
            <span className="panel-damga">
              <Ikon ad={p.ikon} boyut={28} />
            </span>
            <h2>{t(p.ad)}</h2>
            <p>{t(p.aciklama)}</p>
            <span className="panel-git">
              {p.yol.startsWith('/') ? t('Arama sayfasında aç') : t('Panoyu aç')} <span aria-hidden="true">→</span>
            </span>
          </Link>
        ))}
      </div>
      {ozet && <p className="kaynak">{kaynakYazisi('YÖK Atlas')}</p>}
    </>
  );
}

function IlGrafigi({ iller, olcu }: { iller: { ad: string; Devlet: Toplam; Vakıf: Toplam }[]; olcu: Olcu }) {
  const r = useRenkler();
  const ayarlar = useMemo(() => {
    const ilk = iller
      .map((x) => ({ ad: x.ad, d: x.Devlet[olcu], v: x.Vakıf[olcu] }))
      .sort((a, b) => b.d + b.v - (a.d + a.v))
      .slice(0, 15);
    return {
      ...temelAyarlar(r),
      tooltip: { ...(temelAyarlar(r).tooltip as object), trigger: 'axis', axisPointer: { type: 'shadow' }, valueFormatter: (v: number) => sayi(v) },
      legend: { top: 0, left: 0, textStyle: { color: r.ink, fontSize: 13 }, itemWidth: 16, itemHeight: 12 },
      grid: { left: 8, right: 24, top: 32, bottom: 8, containLabel: true },
      xAxis: { type: 'value', ...eksenStili(r), axisLabel: { ...eksenStili(r).axisLabel, formatter: (v: number) => sayi(v) } },
      yAxis: { type: 'category', inverse: true, data: ilk.map((x) => x.ad), ...eksenStili(r), splitLine: { show: false } },
      series: [
        { name: t('Devlet'), type: 'bar', stack: 'tur', barMaxWidth: 20, data: ilk.map((x) => x.d), itemStyle: { color: r.blue } },
        { name: t('Vakıf'), type: 'bar', stack: 'tur', barMaxWidth: 20, data: ilk.map((x) => x.v), itemStyle: { color: r.coral, borderRadius: [0, 4, 4, 0] } },
      ],
    };
  }, [iller, olcu, r]);
  return <Grafik ayarlar={ayarlar} yukseklik={460} etiket={t('Şehirlere göre')} />;
}
