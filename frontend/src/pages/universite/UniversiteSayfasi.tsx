import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';
import { programDetayiGetir, universiteDetayiGetir } from '../../api/katalog';
import { SayfaBulunamadi, SayfaHatasi, SayfaYukleniyor } from '../../components/Durum';
import { eksenStili, Grafik, temelAyarlar, useRenkler } from '../../components/Grafik';
import { degisimSatiri, DegisimListesi } from '../../components/DegisimListesi';
import { Ikon } from '../../components/Ikon';
import { Kilitli } from '../../components/Kilitli';
import { UniGorsel } from '../../components/UniGorsel';
import { Kutucuk } from '../../components/Kutucuk';
import { SiteBasligi } from '../../components/SiteBasligi';
import { PT_ADI } from '../../data/sabitler';
import { TANITIM } from '../../data/tanitim';
import type { Burs, ProgramDetay, PuanTuru, UniversiteDetay } from '../../data/tipler';
import { doluSayilar } from '../../lib/sira';
import { ortanca } from '../panel/ortak';
import { useVeri } from '../../data/useVeri';
import { puanYaz, sayi, t, isim } from '../../i18n';
import { kampusSvg } from '../../lib/kampus';
import { sade } from '../../lib/metin';
import { kaynakYazisi } from '../../lib/kaynak';
import { ORNEK_MOD } from '../../api/ayarlar';


/** /universite/:id — üniversite sayfası. Profil ve program listesi herkese açık; talep analizi girişli. */
export function UniversiteSayfasi() {
  const id = Number(useParams().id);
  const { veri, hata, yukleniyor } = useVeri(() => universiteDetayiGetir(id), [id]);

  useEffect(() => {
    if (veri) document.title = `${veri.ad} · ÜniRota`;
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
  if (!veri) return <SayfaBulunamadi mesaj={t('Bu üniversite bulunamadı.')} />;
  return <UniversiteIcerik u={veri} />;
}

// Harita motoru (three.js) düğmeye basılınca iner; sayfa açılırken indirilmez.
const SehirHaritasi = lazy(() => import('../../components/SehirHaritasi'));

function UniversiteIcerik({ u }: { u: UniversiteDetay }) {
  const [haritaAcik, setHaritaAcik] = useState(false);
  const [pt, setPt] = useState<PuanTuru | ''>('');
  const [suzgec, setSuzgec] = useState('');
  const [hepsi, setHepsi] = useState(false);
  const turler = (Object.keys(PT_ADI) as PuanTuru[]).filter((x) => u.programlar.some((p) => p.puanTuru === x));
  const liste = useMemo(() => {
    const k = sade(suzgec);
    return u.programlar.filter((p) => (!pt || p.puanTuru === pt) && (!k || sade(`${p.ad} ${isim(p.ad)}`).includes(k)));
  }, [u, pt, suzgec]);
  const gorunen = hepsi ? liste : liste.slice(0, 12);
  const kampus = useMemo(() => ({ __html: kampusSvg({ id: u.id, short: u.kisa }, true) }), [u]);

  return (
    <>
      <SiteBasligi />
      <main className="sayfa universite">
        <Link className="geri-bag" to="/universiteler">
          {t('← Üniversitelere dön')}
        </Link>

        <header className="uni-kahraman">
          <div className="uni-kampus" dangerouslySetInnerHTML={kampus} />
          <UniGorsel id={u.id} tur="foto" ad={u.ad} />
          <div className="uni-baslik">
            <UniGorsel id={u.id} tur="logo" ad={u.ad} />
            <ul className="rozetler">
              <li className={u.tur === 'Vakıf' ? 'v' : ''}>{t(u.tur)}</li>
              <li>{u.ilAd}</li>
            </ul>
            <h1>{u.ad}</h1>
          </div>
        </header>

        <section className="kutucuklar bes" aria-label={t('Özet')}>
          <Kutucuk ikon="kitap" deger={sayi(u.programSayisi)} etiket={t('program')} />
          <Kutucuk ikon="koltuk" deger={sayi(u.kontenjan)} etiket={t('kişilik yer')} />
          {u.ogrenci > 0 && <Kutucuk ikon="kisiler" deger={sayi(u.ogrenci)} etiket={t('öğrenci (yaklaşık)')} />}
          {u.yayin > 0 && <Kutucuk ikon="yildiz" deger={sayi(u.yayin)} etiket={t('yayın (OpenAlex)')} />}
          {u.merkezeKm > 0 && (
            <Kutucuk ikon="harita" deger={u.merkezeKm < 1 ? '<1 km' : `${sayi(u.merkezeKm)} km`} etiket={t('il merkezine')} />
          )}
        </section>

        {TANITIM[u.ad] && <Tanitim u={u} />}

        <section className="kart" aria-labelledby="prog-baslik">
          <div className="kart-bas">
            <h2 id="prog-baslik">{t('Bölümler')}</h2>
            <div className="kart-araclar">
              <div className="seg-kucuk" role="group" aria-label={t('Puan türü')}>
                <button type="button" aria-pressed={!pt} onClick={() => setPt('')}>
                  {t('Hepsi')}
                </button>
                {turler.map((x) => (
                  <button key={x} type="button" aria-pressed={pt === x} onClick={() => setPt(x)}>
                    {PT_ADI[x]}
                  </button>
                ))}
              </div>
              <label className="gizli" htmlFor="u-suz">
                {t('Bölüm ara')}
              </label>
              <input
                id="u-suz"
                className="inp kucuk-inp"
                type="search"
                placeholder={t('Bölüm ara')}
                value={suzgec}
                onChange={(e) => setSuzgec(e.target.value)}
              />
            </div>
          </div>
          <p className="kart-alt">{t('En zor girilenden başlayarak.')}</p>
          <div className="tablo-kap">
            <table className="tablo">
              <thead>
                <tr>
                  <th scope="col">{t('Program')}</th>
                  <th scope="col">{t('Puan türü')}</th>
                  <th scope="col" className="sag">
                    {t('Kontenjan')}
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
                {gorunen.map((p) => (
                  <tr key={p.id}>
                    <td data-etiket={t('Program')}>
                      <Link className="satir-baslik" to={`/program/${p.id}`}>
                        {isim(p.ad)}
                      </Link>
                      {p.ogretimDili !== 'Türkçe' && <span className="rozet">{t(p.ogretimDili)}</span>}
                      {p.burs && <span className="rozet">{t(p.burs)}</span>}
                    </td>
                    <td data-etiket={t('Puan türü')}>{p.puanTuru}</td>
                    <td data-etiket={t('Kontenjan')} className="sag num">
                      {sayi(p.kontenjan)}
                    </td>
                    <td data-etiket={t('Taban sıra')} className="sag num guclu">
                      {sayi(p.tabanSira)}
                    </td>
                    <td data-etiket={t('Taban puan')} className="sag num">
                      {puanYaz(p.tabanPuan)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {liste.length === 0 && <p className="liste-bos">{t('Program yok.')}</p>}
          {!hepsi && liste.length > 12 && (
            <div className="daha">
              <button type="button" className="btn alt" onClick={() => setHepsi(true)}>
                {t('Hepsini göster ({n})', { n: liste.length })}
              </button>
            </div>
          )}
        </section>

        <Kilitli
          baslik={t('Talep analizi')}
          aciklama={t('Puan türüne göre kontenjan, burs dağılımı, boş kalan programlar ve dört yılda talebi artan ve azalan bölümler giriş yapınca açılır.')}
        >
          <UniversiteAnalizi u={u} />
        </Kilitli>

        <div className="eylemler">
          <button type="button" className="btn alt" aria-expanded={haritaAcik} aria-controls="sehir-harita" onClick={() => setHaritaAcik((x) => !x)}>
            <Ikon ad="harita" /> {haritaAcik ? t('Haritayı kapat') : t('{il} haritasında gör', { il: u.ilAd })}
          </button>
          <Link className="btn alt" to={`/karsilastir?u=${u.id}`}>
            <Ikon ad="terazi" /> {t('Başka üniversitelerle karşılaştır')}
          </Link>
          <Link className="btn alt" to={`/ara?q=${encodeURIComponent(u.kisa)}`}>
            <Ikon ad="ara" /> {t('Bu üniversitenin programlarını ara')}
          </Link>
        </div>
        {haritaAcik && (
          <section className="kart" id="sehir-harita" aria-labelledby="sh-baslik">
            <div className="kart-bas">
              <h2 id="sh-baslik">{t('{il} haritası', { il: u.ilAd })}</h2>
              <Link className="btn alt" to={`/#il-${u.il}`}>
                <Ikon ad="harita" /> {t('Tüm haritayı ayrıntılı incele')}
              </Link>
            </div>
            <p className="kart-alt">{t('Şehirdeki üniversiteler. Bir iğneye basınca üniversitenin sayfası açılır.')}</p>
            <Suspense fallback={<div className="iskelet" style={{ height: 320 }} />}>
              <SehirHaritasi plaka={u.il} />
            </Suspense>
          </section>
        )}
        <p className="kaynak">
          {ORNEK_MOD || u.yayin > 0 ? kaynakYazisi('YÖK Atlas, OpenAlex') : kaynakYazisi('YÖK Atlas')}
          {TANITIM[u.ad] && ` ${t('Tanıtım: üniversitenin web sitesi.')}`}
        </p>
      </main>
    </>
  );
}

/** Girişli bölüm: puan türüne göre kontenjan ve dört yılda talep değişimi. */
function UniversiteAnalizi({ u }: { u: UniversiteDetay }) {
  const r = useRenkler();
  const detaylar = useVeri(
    () => Promise.all(u.programlar.map((p) => programDetayiGetir(p.id))).then((l) => l.filter((x): x is ProgramDetay => !!x)),
    [u.id],
  );

  const dagilim = useMemo(() => {
    const m = new Map<PuanTuru, number>();
    u.programlar.forEach((p) => m.set(p.puanTuru, (m.get(p.puanTuru) ?? 0) + p.kontenjan));
    return (Object.keys(PT_ADI) as PuanTuru[]).filter((x) => m.has(x)).map((x) => ({ pt: x, kontenjan: m.get(x)! }));
  }, [u]);

  const ayarlar = useMemo(
    () => ({
      ...temelAyarlar(r),
      tooltip: { ...(temelAyarlar(r).tooltip as object), valueFormatter: (v: number) => sayi(v) },
      grid: { left: 8, right: 48, top: 8, bottom: 8, containLabel: true },
      xAxis: { type: 'value', ...eksenStili(r), axisLabel: { ...eksenStili(r).axisLabel, formatter: (v: number) => sayi(v) } },
      yAxis: { type: 'category', inverse: true, data: dagilim.map((d) => PT_ADI[d.pt]), ...eksenStili(r), splitLine: { show: false } },
      series: [
        {
          name: t('Kontenjan'),
          type: 'bar',
          barMaxWidth: 28,
          data: dagilim.map((d) => d.kontenjan),
          itemStyle: { color: r.blue, borderRadius: [0, 4, 4, 0] },
          label: { show: true, position: 'right', color: r.ink, fontWeight: 700, formatter: (o: { value: number }) => sayi(o.value) },
        },
      ],
    }),
    [dagilim, r],
  );

  const degisimler = useMemo(() => {
    return (detaylar.veri ?? [])
      .map((p) => degisimSatiri(p, p.yillar))
      .sort((x, y) => x.oran - y.oran);
  }, [detaylar.veri]);
  // Bu yılki doluluk: puan türüne göre kontenjan, yerleşen ve boş kalan yer.
  const doluluk = useMemo(() => {
    const m = new Map<PuanTuru, { k: number; y: number }>();
    (detaylar.veri ?? []).forEach((p) => {
      const son = p.yillar[p.yillar.length - 1];
      if (!son) return;
      const d = m.get(p.puanTuru) ?? { k: 0, y: 0 };
      if (son.kontenjan !== null) m.set(p.puanTuru, { k: d.k + son.kontenjan, y: d.y + Math.min(son.yerlesen, son.kontenjan) });
    });
    const satirlar = (Object.keys(PT_ADI) as PuanTuru[])
      .filter((x) => m.has(x))
      .map((x) => ({ pt: x, ...m.get(x)!, oran: m.get(x)!.y / Math.max(1, m.get(x)!.k) }));
    return { satirlar, bos: satirlar.reduce((a, d) => a + d.k - d.y, 0), toplam: satirlar.reduce((a, d) => a + d.k, 0) };
  }, [detaylar.veri]);
  const artan = degisimler.slice(0, 5);
  const azalan = degisimler.slice(-5).reverse().filter((x) => x.oran > 0);

  return (
    <>
    <div className="iki-sutun">
      <section className="kart" aria-labelledby="dag-baslik">
        <h2 id="dag-baslik">{t('Puan türüne göre kontenjan')}</h2>
        <p className="kart-alt">{t('Bu yılki toplam kontenjanın puan türlerine dağılımı.')}</p>
        <Grafik ayarlar={ayarlar} yukseklik={Math.max(140, dagilim.length * 56)} etiket={t('Puan türüne göre kontenjan')} />
        <h3 className="alt-baslik">{t('Bu yıl boş kalan yer')}</h3>
        {detaylar.yukleniyor && !detaylar.veri ? (
          <div className="iskelet" style={{ height: 160 }} />
        ) : (
          <>
            <p className="bos-yer">
              <b className="num">{sayi(doluluk.bos)}</b> <span>{t('kontenjan dolmadı')}</span>{doluluk.toplam > 0 && <span className="num"> ({t('toplam kontenjan içinde %{p}', { p: Math.round((doluluk.bos / doluluk.toplam) * 100) })})</span>}
            </p>
            <ul className="doluluk-liste">
              {doluluk.satirlar.map((d) => (
                <li key={d.pt}>
                  <span className="dl-ad">{PT_ADI[d.pt]}</span>
                  <span className="dl-cubuk" aria-hidden="true">
                    <i style={{ width: `${Math.round(d.oran * 100)}%` }} />
                  </span>
                  <span className="dl-oran num">{Math.round(d.oran * 100)}%</span>
                  <small>{t('{y} / {k} yer doldu', { y: sayi(d.y), k: sayi(d.k) })} · {t('{b} yer boş (%{p})', { b: sayi(d.k - d.y), p: Math.round(((d.k - d.y) / Math.max(1, d.k)) * 100) })}</small>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
      <section className="kart" aria-labelledby="tal-baslik">
        <h2 id="tal-baslik">{t('Dört yılda talep')}</h2>
        <p className="kart-alt">{t('Taban sırası küçülen bölüme talep artmıştır.')}</p>
        <h3 className="alt-baslik">{t('Talebi en çok artanlar')}</h3>
        <DegisimListesi satirlar={artan} />
        <h3 className="alt-baslik">{t('Talebi azalanlar')}</h3>
        <DegisimListesi satirlar={azalan} />
      </section>
    </div>
    <div className={u.tur === 'Vakıf' ? 'iki-sutun' : undefined}>
      {u.tur === 'Vakıf' && <BursDagilimi u={u} />}
      <BosProgramlar u={u} />
    </div>
    </>
  );
}

const BURS_SIRASI: Burs[] = ['Tam burslu', '%50 indirimli', '%25 indirimli', 'Ücretli'];

/** Vakıf üniversitesinde burs türlerine göre program, kontenjan ve ortanca taban sıra (şartname §10.5, §12.2). */
function BursDagilimi({ u }: { u: UniversiteDetay }) {
  const satirlar = useMemo(
    () =>
      BURS_SIRASI.map((b) => {
        const l = u.programlar.filter((x) => x.burs === b);
        const tb = doluSayilar(l.map((x) => x.tabanSira));
        return { b, program: l.length, kontenjan: l.reduce((a, x) => a + x.kontenjan, 0), orta: tb.length ? ortanca(tb) : null };
      }).filter((x) => x.program > 0),
    [u],
  );
  const enCok = Math.max(1, ...satirlar.map((x) => x.kontenjan));
  return (
    <section className="kart" aria-labelledby="burs-baslik">
      <h2 id="burs-baslik">{t('Burs dağılımı')}</h2>
      <p className="kart-alt">{t('Bu yılki programların burs türüne göre kontenjanı ve ortanca taban sırası.')}</p>
      {satirlar.length === 0 ? (
        <p className="liste-bos">{t('Burs bilgisi yok.')}</p>
      ) : (
        <ul className="doluluk-liste">
          {satirlar.map((d) => (
            <li key={d.b}>
              <span className="dl-ad">{t(d.b)}</span>
              <span className="dl-cubuk" aria-hidden="true">
                <i style={{ width: `${Math.round((d.kontenjan / enCok) * 100)}%` }} />
              </span>
              <span className="dl-oran num">{sayi(d.kontenjan)}</span>
              <small>{t('{n} program · ortanca sıra {s}', { n: sayi(d.program), s: sayi(d.orta) })}</small>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Bu yıl kontenjanı dolmayan programlar, en çok boş yeri olan önce. */
function BosProgramlar({ u }: { u: UniversiteDetay }) {
  const [hepsi, setHepsi] = useState(false);
  const liste = useMemo(
    () =>
      u.programlar
        .map((p) => ({ p, bos: Math.max(0, p.kontenjan - p.yerlesen) }))
        .filter((x) => x.bos > 0)
        .sort((a, b) => b.bos - a.bos),
    [u],
  );
  const gorunen = hepsi ? liste : liste.slice(0, 6);
  return (
    <section className="kart" aria-labelledby="bosp-baslik">
      <h2 id="bosp-baslik">{t('Boş kalan programlar')}</h2>
      <p className="kart-alt">
        {liste.length ? t('Bu yıl {n} programın kontenjanı dolmadı.', { n: sayi(liste.length) }) : t('Bu yıl bütün programların kontenjanı doldu.')}
      </p>
      {liste.length > 0 && (
        <ul className="liste">
          {gorunen.map(({ p, bos }) => (
            <li key={p.id}>
              <Link to={`/program/${p.id}`}>
                <span>
                  <b>{isim(p.ad)}</b>
                  <small>{t('{y} / {k} yer doldu', { y: sayi(p.yerlesen), k: sayi(p.kontenjan) })}</small>
                </span>
                <span className="num liste-sayi">{t('{n} boş', { n: sayi(bos) })}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {!hepsi && liste.length > 6 && (
        <div className="daha">
          <button type="button" className="btn alt" onClick={() => setHepsi(true)}>
            {t('Hepsini göster ({n})', { n: liste.length })}
          </button>
        </div>
      )}
    </section>
  );
}

/** Üniversitenin kısa tanıtımı (şimdilik 6 üniversite için örnek veri, bkz. data/tanitim.ts). */
function Tanitim({ u }: { u: UniversiteDetay }) {
  const x = TANITIM[u.ad];
  return (
    <section className="kart" aria-labelledby="tan-baslik">
      <h2 id="tan-baslik">{t('Hakkında')}</h2>
      <div className="tanitim">
        <p>{t(x.ozet)}</p>
        <dl>
          <dt>{t('Kuruluş')}</dt>
          <dd className="num">{x.kurulus}</dd>
          <dt>{t('Yerleşke')}</dt>
          <dd>{t(x.yerleske)}</dd>
          <dt>{t('Öğretim dili')}</dt>
          <dd>{t(x.dil)}</dd>
          <dt>{t('Web sitesi')}</dt>
          <dd>
            <a href={x.web} target="_blank" rel="noreferrer">
              {x.web.replace(/^https?:\/\/(www\.)?/, '')}
            </a>
          </dd>
        </dl>
      </div>
    </section>
  );
}
