import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';
import { NET_ALANLARI, programDetayiGetir, programlariGetir, programNetleriGetir, tumYillariGetir } from '../../api/katalog';
import { dolmadiSerisi, eksenStili, Grafik, temelAyarlar, useRenkler } from '../../components/Grafik';
import { SayfaBulunamadi, SayfaHatasi, SayfaYukleniyor } from '../../components/Durum';
import { Ikon } from '../../components/Ikon';
import { BenzerProgramlar, IcgoruKarti } from '../../components/IcgoruKarti';
import { Kilitli } from '../../components/Kilitli';
import { Kutucuk } from '../../components/Kutucuk';
import { SiteBasligi } from '../../components/SiteBasligi';
import { PT_ADI } from '../../data/sabitler';
import type { ProgramDetay } from '../../data/tipler';
import { useVeri } from '../../data/useVeri';
import { puanYaz, sayi, t, YEREL, isim } from '../../i18n';
import { bolumSlug, dilEtiketi, programEkleri } from '../../lib/bolumler';
import { degisimOrani, doluSayilar, dolulukOrani, siraFarki, siraYokNedeni } from '../../lib/sira';
import { kaynakYazisi } from '../../lib/kaynak';

const SehirHaritasi = lazy(() => import('../../components/SehirHaritasi'));

/**
 * /program/:id — bir programın sayfası. Ham veri (dört yılın taban sırası, kontenjanı, yerleşeni) herkese açık;
 * aynı bölümün Türkiye geneliyle karşılaştıran yorum girişli.
 */
export function ProgramSayfasi() {
  const id = Number(useParams().id);
  const { veri, hata, yukleniyor } = useVeri(() => programDetayiGetir(id), [id]);

  useEffect(() => {
    if (veri) document.title = `${isim(veri.ad)} · ${veri.universiteKisa} · ÜniRota`;
    return () => {
      document.title = 'ÜniRota';
    };
  }, [veri]);
  useEffect(() => {
    // Yeni tarayıcılarda scrollTo bir Promise döndürüyor; efekt temizleme fonksiyonundan başka şey döndürmemeli.
    window.scrollTo(0, 0);
  }, [id]);

  if (yukleniyor && !veri) return <SayfaYukleniyor />;
  if (hata) return <SayfaHatasi />;
  if (!veri) return <SayfaBulunamadi mesaj={t('Bu program bulunamadı.')} />;
  return <ProgramIcerik p={veri} />;
}

function ProgramIcerik({ p }: { p: ProgramDetay }) {
  const [haritaAcik, setHaritaAcik] = useState(false);
  const ilk = p.yillar[0];
  const son = p.yillar[p.yillar.length - 1];
  // İlk ya da son yıl dolmadıysa taban sıra yok; değişim hesaplanamaz ("%0, pek değişmedi" demeyelim).
  const degisimHam = degisimOrani(ilk?.tabanSira, son?.tabanSira);
  const degisim = degisimHam ?? 0;
  const yon = degisim < -0.03 ? 'zor' : degisim > 0.03 ? 'kolay' : 'ayni';

  return (
    <>
      <SiteBasligi />
      <main className="sayfa program">
        <Link className="geri-bag" to="/ara">
          {t('← Aramaya dön')}
        </Link>

        <header className="kahraman">
          <div className="kahraman-metin">
            <p className="ust-yazi">
              <Link to={`/universite/${p.universiteId}`}>{p.universiteAd}</Link> · {p.ilAd}
            </p>
            <h1>{isim(p.ad)}</h1>
            <ul className="rozetler" aria-label={t('Programın özellikleri')}>
              <li className={p.tur === 'Vakıf' ? 'v' : ''}>{t(p.tur)}</li>
              <li>
                {PT_ADI[p.puanTuru]}
              </li>
              <li>{t(p.ogretimDili)}</li>
              {p.burs && <li>{t(p.burs)}</li>}
            </ul>
          </div>
          <TabanRozeti sira={p.tabanSira} yil={son?.yil ?? 2026} />
        </header>

        <section className="kutucuklar dort" aria-label={t('Özet')}>
          <Kutucuk ikon="koltuk" deger={sayi(p.kontenjan)} etiket={t('kişilik kontenjan')} />
          <Kutucuk ikon="kitap" deger={puanYaz(p.tabanPuan)} etiket={t('taban puan ({pt})', { pt: p.puanTuru })} />
          <Kutucuk
            ikon="para"
            deger={p.ucret ? `${sayi(p.ucret)} TL` : p.tur === 'Devlet' ? t('Ücretsiz') : t('Tam burslu')}
            etiket={p.ucret ? t('yıllık ücret') : t('ücret')}
          />
          <Kutucuk
            ikon="grafik"
            deger={degisimHam === null ? '–' : `${degisim > 0 ? '+' : ''}${Math.round(degisim * 100)}%`}
            etiket={t('taban sırada 4 yıllık değişim')}
            not={
              degisimHam === null
                ? t('Taban sırası olmayan yıl olduğu için hesaplanamadı.')
                : yon === 'zor'
                  ? t('Girmesi zorlaştı: {a} → {b}', { a: sayi(ilk?.tabanSira), b: sayi(son?.tabanSira) })
                  : yon === 'kolay'
                    ? t('Girmesi kolaylaştı: {a} → {b}', { a: sayi(ilk?.tabanSira), b: sayi(son?.tabanSira) })
                    : t('Pek değişmedi: {a} → {b}', { a: sayi(ilk?.tabanSira), b: sayi(son?.tabanSira) })
            }
          />
        </section>

        <div className="iki-sutun">
          <TabanKarti p={p} />

          <section className="kart" aria-labelledby="dg-baslik">
            <h2 id="dg-baslik">{t('Aynı bölüm, başka okullarda')}</h2>
            <p className="kart-alt">{t('Taban sırası bu programa en yakın olanlar.')}</p>
            <ul className="liste">
              {p.digerleri.map((x) => (
                <li key={x.id}>
                  <Link to={`/program/${x.id}`}>
                    <span>
                      <b>{x.universiteAd}</b>
                      <small>
                        {t(x.tur)} · {x.ilAd}
                        {x.puanTuru === 'TYT' ? ` · ${t('2 yıllık önlisans')}` : ''}
                        {x.burs ? ` · ${t(x.burs)}` : ''}
                        {(() => { const d = dilEtiketi(x.ogretimDili, x.universiteId === p.universiteId, t); return d ? ` · ${d}` : ''; })()}
                        {programEkleri(x.ad).map((e) => ` · ${t(e)}`).join('')}
                      </small>
                    </span>
                    <span className={`num liste-sayi${x.tabanSira !== null && p.tabanSira !== null && x.tabanSira < p.tabanSira ? ' daha-zor' : ''}`}>
                      {sayi(x.tabanSira)}
                    </span>
                  </Link>
                </li>
              ))}
              {p.digerleri.length === 0 && <li className="liste-bos">{t('Bu bölüm başka bir okulda yok.')}</li>}
            </ul>
            <Link className="bl-bag" to={`/bolum/${bolumSlug(p.bolum)}`}>
              {t('{b} bölümünün bütün okulları', { b: isim(p.bolum) })} <span aria-hidden="true">→</span>
            </Link>
          </section>
        </div>

        <section className="kart" aria-labelledby="kd-baslik">
          <h2 id="kd-baslik">{t('Kontenjan ve doluluk trendi')}</h2>
          <p className="kart-alt">{t('Çerçeve kontenjanı, dolu çubuk yerleşen öğrenciyi gösterir.')}</p>
          <DolulukGrafigi p={p} />
          <table className="tablo kucuk-tablo">
            <caption className="gizli">{t('Kontenjan ve doluluk trendi')}</caption>
            <thead>
              <tr>
                <th scope="col">{t('Yıl')}</th>
                <th scope="col" className="sag">
                  {t('Kontenjan')}
                </th>
                <th scope="col" className="sag">
                  {t('Yerleşen')}
                </th>
                <th scope="col" className="sag">
                  {t('Doluluk')}
                </th>
                <th scope="col" className="sag">
                  {t('Taban sıra')}
                </th>
                <th scope="col" className="sag">
                  {t('Taban puan')}
                </th>
              </tr>
            </thead>
            <tbody>
              {p.yillar.map((y) => (
                <tr key={y.yil}>
                  <td>{y.yil}</td>
                  <td className="sag num">{sayi(y.kontenjan)}</td>
                  <td className="sag num">{sayi(y.yerlesen)}</td>
                  <td className="sag num">{y.kontenjan ? `${Math.round(Math.min(1, y.yerlesen / y.kontenjan) * 100)}%` : '–'}</td>
                  <td className="sag num">{sayi(y.tabanSira)}</td>
                  <td className="sag num">{puanYaz(y.tabanPuan)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <NetKarti id={p.id} />

        <Kilitli baslik={t('Bu programı nasıl okumalı?')} aciklama={t('Programı Türkiye’deki aynı bölümlerle karşılaştıran yorumumuz giriş yapınca açılır.')}>
          <IcgoruKarti p={p} />
          <ProgramYorumu p={p} />
          <BenzerProgramlar p={p} />
        </Kilitli>

        <div className="eylemler">
          <Link className="btn pri" to={`/universite/${p.universiteId}`}>
            <Ikon ad="okul" /> {t('Üniversite sayfası')}
          </Link>
          <Link className="btn alt" to={`/bolum/${bolumSlug(p.bolum)}`}>
            <Ikon ad="kitap" /> {t('Bölüm sayfası')}
          </Link>
          <button type="button" className="btn alt" aria-expanded={haritaAcik} aria-controls="sehir-harita" onClick={() => setHaritaAcik((x) => !x)}>
            <Ikon ad="harita" /> {haritaAcik ? t('Haritayı kapat') : t('{il} haritası', { il: p.ilAd })}
          </button>
        </div>
        {haritaAcik && (
          <section className="kart" id="sehir-harita" aria-labelledby="sh-baslik">
            <div className="kart-bas">
              <h2 id="sh-baslik">{t('{il} haritası', { il: p.ilAd })}</h2>
              <Link className="btn alt" to={`/#il-${p.il}`}>
                <Ikon ad="harita" /> {t('Tüm haritayı ayrıntılı incele')}
              </Link>
            </div>
            <p className="kart-alt">{t('Şehirdeki üniversiteler. Bir iğneye basınca üniversitenin sayfası açılır.')}</p>
            <Suspense fallback={<div className="iskelet" style={{ height: 320 }} />}>
              <SehirHaritasi plaka={p.il} />
            </Suspense>
          </section>
        )}
        <p className="kaynak">{kaynakYazisi('YÖK Atlas')}</p>
      </main>
    </>
  );
}

/** Kahraman alanındaki büyük taban sıra rozeti. */
function TabanRozeti({ sira, yil }: { sira: number | null; yil: number }) {
  return (
    <div className="taban-rozeti">
      <span>{t('{y} taban sırası', { y: yil })}</span>
      <b className="num">{sayi(sira)}</b>
    </div>
  );
}

/** Dört yılın taban sırası ya da taban puanı; üstteki düğmeyle değişir. */
function TabanKarti({ p }: { p: ProgramDetay }) {
  const [olcu, setOlcu] = useState<'sira' | 'puan'>('sira');
  return (
    <section className="kart" aria-labelledby="tb-baslik">
      <div className="kart-bas">
        <h2 id="tb-baslik">{olcu === 'sira' ? t('Dört yılda taban sıra') : t('Dört yılda taban puan')}</h2>
        <div className="seg-kucuk" role="group" aria-label={t('Grafikte ne gösterilsin?')}>
          <button type="button" aria-pressed={olcu === 'sira'} onClick={() => setOlcu('sira')}>
            {t('Sıra')}
          </button>
          <button type="button" aria-pressed={olcu === 'puan'} onClick={() => setOlcu('puan')}>
            {t('Puan')}
          </button>
        </div>
      </div>
      <p className="kart-alt">
        {olcu === 'sira' ? t('Sayı küçüldükçe girmek zorlaşır. Bu yıl koyu renkte.') : t('Puan yükseldikçe girmek zorlaşır. Bu yıl koyu renkte.')}
      </p>
      {olcu === 'sira' ? <TabanGrafigi p={p} /> : <PuanGrafigi p={p} />}
    </section>
  );
}

function PuanGrafigi({ p }: { p: ProgramDetay }) {
  const r = useRenkler();
  const ayarlar = useMemo(() => {
    const son = p.yillar.length - 1;
    const degerler = doluSayilar(p.yillar.map((y) => y.tabanPuan));
    const enAz = degerler.length ? Math.floor((Math.min(...degerler) - 15) / 10) * 10 : 0;
    return {
      ...temelAyarlar(r),
      tooltip: {
        ...(temelAyarlar(r).tooltip as object),
        valueFormatter: (v: number) => puanYaz(v),
      },
      // Puanı olmayan yıl: program açıktı ama dolmadı; yılın altında yazsın.
      xAxis: {
        type: 'category',
        data: p.yillar.map((y) => String(y.yil)),
        ...eksenStili(r),
        axisLabel: {
          ...eksenStili(r).axisLabel,
          formatter: (v: string, i: number) => (p.yillar[i]?.tabanPuan ? v : `${v}\n{d|${siraYokNedeni(p.yillar[i]) === 'aciklanmadi' ? t('puan yok') : t('dolmadı')}}`),
          rich: {
            d: {
              color: r.muted,
              fontSize: 11,
              fontWeight: 700,
              padding: [4, 0, 0, 0],
            },
          },
        },
        splitLine: { show: false },
      },
      yAxis: { type: 'value', min: Math.max(0, enAz), ...eksenStili(r) },
      series: [
        {
          name: t('Taban puan'),
          type: 'line',
          smooth: false,
          symbolSize: 12,
          lineStyle: { color: r.blue, width: 3 },
          data: p.yillar.map((y, i) => ({
            value: y.tabanPuan,
            itemStyle: {
              color: i === son ? r.blue : r.r2,
              borderColor: r.blue,
              borderWidth: 2,
            },
          })),
          label: {
            show: true,
            position: 'top',
            color: r.ink,
            fontWeight: 700,
            formatter: (o: { value: number }) => puanYaz(o.value),
          },
        },
      ],
    };
  }, [p, r]);
  return (
    <Grafik
      ayarlar={ayarlar}
      yukseklik={330}
      etiket={t('Taban puan 2023-2026: {v}', {
        v: p.yillar.map((y) => puanYaz(y.tabanPuan)).join(', '),
      })}
    />
  );
}

function TabanGrafigi({ p }: { p: ProgramDetay }) {
  const r = useRenkler();
  const ayarlar = useMemo(() => {
    const son = p.yillar.length - 1;
    return {
      ...temelAyarlar(r),
      tooltip: {
        ...(temelAyarlar(r).tooltip as object),
        valueFormatter: (v: number) => sayi(v),
      },
      xAxis: {
        type: 'category',
        data: p.yillar.map((y) => String(y.yil)),
        ...eksenStili(r),
        splitLine: { show: false },
      },
      yAxis: {
        type: 'value',
        ...eksenStili(r),
        axisLabel: {
          ...eksenStili(r).axisLabel,
          formatter: (v: number) => sayi(v),
        },
      },
      series: [
        {
          name: t('Taban sıra'),
          type: 'bar',
          barMaxWidth: 56,
          barGap: '-100%',
          z: 2,
          data: p.yillar.map((y, i) => ({
            value: y.tabanSira,
            itemStyle: {
              color: i === son ? r.blue : r.r2,
              borderRadius: [4, 4, 0, 0],
            },
          })),
          label: {
            show: true,
            position: 'top',
            color: r.ink,
            fontWeight: 700,
            formatter: (o: { value: number }) => sayi(o.value),
          },
        },
        dolmadiSerisi(
          r,
          p.yillar.map((y) => y.tabanSira),
          Math.max(1, ...doluSayilar(p.yillar.map((y) => y.tabanSira))) * 0.12,
          56,
          true,
          p.yillar,
        ),
      ],
    };
  }, [p, r]);
  return (
    <Grafik
      ayarlar={ayarlar}
      yukseklik={330}
      etiket={t('Taban sıra 2023-2026: {v}', {
        v: p.yillar.map((y) => sayi(y.tabanSira)).join(', '),
      })}
    />
  );
}

function DolulukGrafigi({ p }: { p: ProgramDetay }) {
  const r = useRenkler();
  const ayarlar = useMemo(
    () => ({
      ...temelAyarlar(r),
      tooltip: {
        ...(temelAyarlar(r).tooltip as object),
        valueFormatter: (v: number) => sayi(v),
      },
      legend: {
        top: 0,
        left: 0,
        textStyle: { color: r.ink, fontSize: 13 },
        itemWidth: 16,
        itemHeight: 12,
      },
      xAxis: {
        type: 'category',
        data: p.yillar.map((y) => String(y.yil)),
        ...eksenStili(r),
        splitLine: { show: false },
      },
      yAxis: { type: 'value', ...eksenStili(r) },
      series: [
        {
          name: t('Kontenjan'),
          type: 'bar',
          barMaxWidth: 56,
          barGap: '-100%',
          z: 1,
          data: p.yillar.map((y) => y.kontenjan),
          itemStyle: {
            color: 'transparent',
            borderColor: r.blue,
            borderWidth: 2,
            borderRadius: [4, 4, 0, 0],
          },
        },
        {
          name: t('Yerleşen'),
          type: 'bar',
          barMaxWidth: 56,
          z: 2,
          data: p.yillar.map((y) => y.yerlesen),
          itemStyle: {
            color: r.blue,
            borderRadius: [4, 4, 0, 0],
            borderColor: r.card,
            borderWidth: 2,
          },
        },
      ],
    }),
    [p, r],
  );
  return <Grafik ayarlar={ayarlar} etiket={t('Kontenjan ve doluluk trendi')} />;
}

/** Girişli yorum: bu program, Türkiye'deki aynı adlı programların ortancasına göre nerede? */
function ProgramYorumu({ p }: { p: ProgramDetay }) {
  const kiyas = useVeri(async () => {
    const [ps, yillar] = await Promise.all([programlariGetir(), tumYillariGetir()]);
    const ayni = ps.filter((x) => x.bolum === p.bolum);
    const degisim = (id: number) => {
      const y = yillar.get(id);
      return y && y.length > 1 ? degisimOrani(y[0].tabanSira, y[y.length - 1].tabanSira) : null;
    };
    const doluluk = (id: number) => dolulukOrani(yillar.get(id)?.at(-1));
    const sirali = [...ayni].sort((a, b) => siraFarki(a.tabanSira, b.tabanSira));
    return {
      okulSayisi: ayni.length,
      sira: sirali.findIndex((x) => x.id === p.id) + 1,
      degisimOrta: ortanca(ayni.map((x) => degisim(x.id)).filter((v): v is number => v !== null)),
      dolulukOrta: ortanca(ayni.map((x) => doluluk(x.id)).filter((v): v is number => v !== null)),
      siraOrta: ortanca(doluSayilar(ayni.map((x) => x.tabanSira))),
    };
  }, [p.id]);

  if (!kiyas.veri) return <div className="iskelet" style={{ height: 220 }} />;
  const k = kiyas.veri;
  const ilk = p.yillar[0];
  const son = p.yillar[p.yillar.length - 1];
  const degisimHam = degisimOrani(ilk?.tabanSira, son?.tabanSira);
  const degisim = degisimHam ?? 0;
  const doluluk = dolulukOrani(son) ?? 0;
  const yuzde = (x: number) => `${x > 0 ? '+' : ''}${Math.round(x * 100)}%`;

  const satirlar = [
    {
      ad: t('Girmek ne kadar zor?'),
      bu: sayi(p.tabanSira),
      orta: sayi(k.siraOrta),
      yorum:
        p.tabanSira === null
          ? siraYokNedeni(p.yillar[p.yillar.length - 1]) === 'aciklanmadi'
            ? t('Bu yıl taban sıra açıklanmadı.')
            : t('Bu yıl kontenjan dolmadı, taban sıra yok.')
          : k.okulSayisi > 1
            ? t('Aynı bölüm {n} okulda var; bu program en zor {s}. sırada.', {
                n: k.okulSayisi,
                s: k.sira,
              })
            : t('Bu bölüm yalnız bu okulda var.'),
      iyi: p.tabanSira !== null && p.tabanSira <= k.siraOrta,
    },
    {
      ad: t('Talep nasıl değişiyor?'),
      bu: degisimHam === null ? '–' : yuzde(degisim),
      orta: yuzde(k.degisimOrta),
      yorum:
        degisimHam === null
          ? t('Taban sırası olmayan yıl olduğu için hesaplanamadı.')
          : degisim < k.degisimOrta - 0.03
            ? t('Taban sırası Türkiye genelinden hızlı küçülüyor: talep daha çok artıyor.')
            : degisim > k.degisimOrta + 0.03
              ? t('Taban sırası Türkiye genelinden hızlı büyüyor: talep geride kalıyor.')
              : t('Talep Türkiye geneliyle aynı yolda.'),
      iyi: degisimHam !== null && degisim <= k.degisimOrta + 0.03,
    },
    {
      ad: t('Kontenjan doluyor mu?'),
      bu: `${Math.round(doluluk * 100)}%`,
      orta: `${Math.round(k.dolulukOrta * 100)}%`,
      yorum:
        doluluk >= 0.999
          ? t('Bu yıl bütün yerler doldu.')
          : doluluk < k.dolulukOrta - 0.05
            ? t('Türkiye genelinden daha çok yer boş kaldı.')
            : t('Doluluk Türkiye geneline yakın.'),
      iyi: doluluk >= k.dolulukOrta - 0.05,
    },
  ];

  return (
    <section className="kart" aria-labelledby="yorum-baslik">
      <h2 id="yorum-baslik">{t('Bu programı nasıl okumalı?')}</h2>
      <p className="kart-alt">{t('Bu program ile Türkiye’deki aynı bölümlerin ortancası. Yorumlar bizim; karar senin.')}</p>
      <ul className="yorum-liste">
        {satirlar.map((x) => (
          <li key={x.ad} className={x.iyi ? 'iyi' : 'dikkat'}>
            <h3>{x.ad}</h3>
            <div className="yorum-sayilar">
              <span>
                <small>{t('Bu program')}</small>
                <b className="num">{x.bu}</b>
              </span>
              <span>
                <small>{t('Türkiye ortancası')}</small>
                <b className="num">{x.orta}</b>
              </span>
            </div>
            <p>{x.yorum}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

function ortanca(l: number[]): number {
  if (!l.length) return 0;
  const s = [...l].sort((a, c) => a - c);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** Yerleşenlerin ortalama netleri (YÖK Atlas). Veri yoksa hiçbir şey göstermez. */
function NetKarti({ id }: { id: number }) {
  const { veri } = useVeri(() => programNetleriGetir(id), [id]);
  if (!veri || !veri.length) return null;
  // Yalnız en az bir yılda değeri olan dersler (programın puan türüne göre değişir).
  const alanlar = NET_ALANLARI.filter((a) => veri.some((y) => y.netler[a.kolon] !== null));
  if (!alanlar.length) return null;
  const netYaz = (v: number | null) => (v === null ? '–' : v.toLocaleString(YEREL, { maximumFractionDigits: 2 }));
  return (
    <section className="kart" aria-labelledby="net-baslik">
      <h2 id="net-baslik">{t('Yerleşenlerin ortalama netleri')}</h2>
      <p className="kart-alt">{t('Bu programa yerleşen öğrencilerin derslere göre ortalama net sayısı.')}</p>
      <div className="tablo-kap">
        <table className="tablo kucuk-tablo">
          <caption className="gizli">{t('Yerleşenlerin ortalama netleri')}</caption>
          <thead>
            <tr>
              <th scope="col">{t('Ders')}</th>
              {veri.map((y) => (
                <th key={y.yil} scope="col" className="sag">
                  {y.yil}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {alanlar.map((a) => (
              <tr key={a.kolon}>
                <th scope="row">{t(a.ad)}</th>
                {veri.map((y) => (
                  <td key={y.yil} className="sag num">
                    {netYaz(y.netler[a.kolon])}
                  </td>
                ))}
              </tr>
            ))}
            {veri.some((y) => y.obp !== null) && (
              <tr>
                <th scope="row">{t('Ortaöğretim başarı puanı (OBP)')}</th>
                {veri.map((y) => (
                  <td key={y.yil} className="sag num">
                    {netYaz(y.obp)}
                  </td>
                ))}
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
