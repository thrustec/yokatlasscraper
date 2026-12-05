import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { bolumDetayiGetir, bolumleriGetir, type BolumDetay } from '../../api/katalog';
import { BolumResmi } from '../../components/BolumResmi';
import { SayfaBulunamadi, SayfaHatasi, SayfaYukleniyor } from '../../components/Durum';
import { eksenStili, Grafik, temelAyarlar, useRenkler } from '../../components/Grafik';
import { Harita3B } from '../../components/Harita3B';
import { Ikon } from '../../components/Ikon';
import { Kilitli } from '../../components/Kilitli';
import { Kutucuk } from '../../components/Kutucuk';
import { SecimKutusu, type Secenek } from '../../components/SecimKutusu';
import { SiteBasligi } from '../../components/SiteBasligi';
import { PT_ADI } from '../../data/sabitler';
import type { ProgramOzet } from '../../data/tipler';
import { useVeri } from '../../data/useVeri';
import { DIL, puanYaz, sayi, t, isim } from '../../i18n';
import { dilEtiketi, dilIkizleri, GRUP, programEkleri } from '../../lib/bolumler';
import { dilListesi } from '../../lib/metin';
import { siraFarki, siraFarkiTers } from '../../lib/sira';
import { kaynakYazisi } from '../../lib/kaynak';
import { DOSYA_MOD, ORNEK_MOD } from '../../api/ayarlar';

type Siralama = 'zor' | 'kolay' | 'kontenjan' | 'sehir';
const SAYFA = 20;
/** Bölüm koduyla doğrudan bölüm sayfasına bağlanabilmek için ETL'den yokatlas_bolum_kodu bekleniyor; şimdilik ana sayfa. */
const YOK_ATLAS = 'https://yokatlas.yok.gov.tr/';
const RM = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Yüzde: Türkçede %71, İngilizcede 71%. */
const yuzde = (n: number) => (DIL === 'en' ? `${n}%` : `%${n}`);
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/**
 * /bolum/:slug — bir bölümün sayfası, tamamı veriden: nerede okunur (harita + okul listesi), girmek için hangi sıra
 * gerekir, mezunları iş buluyor mu (TÜİK). Açıklama tek cümle; ayrıntılı tanıtım için YÖK Atlas'a bağlantı.
 * Ham veri herkese açık; dört yıllık eğilim yorumu giriş ister.
 */
export function BolumSayfasi() {
  const slug = useParams().slug ?? '';
  const { veri, hata, yukleniyor } = useVeri(() => bolumDetayiGetir(slug), [slug]);

  useEffect(() => {
    if (veri) document.title = `${isim(veri.ad)} · ÜniRota`;
    return () => {
      document.title = 'ÜniRota';
    };
  }, [veri]);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [slug]);

  if (yukleniyor && !veri) return <SayfaYukleniyor />;
  if (hata) return <SayfaHatasi />;
  if (!veri) return <SayfaBulunamadi mesaj={t('Bu bölüm bulunamadı.')} />;
  return <BolumIcerik b={veri} />;
}

function BolumIcerik({ b }: { b: BolumDetay }) {
  const grup = GRUP.get(b.grup)!;
  const anaPt = b.puanTurleri[0];
  const siraAdresi = `/sira?${new URLSearchParams({ ...(anaPt !== 'SAY' ? { pt: anaPt } : {}), b: b.ad })}`;
  const araAdresi = `/ara?${new URLSearchParams({ q: isim(b.ad), ...(b.puanTurleri.length === 1 ? { pt: anaPt } : {}) })}`;

  return (
    <>
      <SiteBasligi />
      <main className="sayfa bolum">
        <Link className="geri-bag" to="/bolumler">
          {t('← Bütün bölümler')}
        </Link>

        <header className="kahraman bl-kahraman">
          <BolumResmi grup={b.grup} />
          <div className="kahraman-metin">
            {grup.ad !== b.ad && (
              <p className="ust-yazi">
                <Link to={`/bolumler?g=${b.grup}`}>{t(grup.ad)}</Link>
              </p>
            )}
            <h1>{isim(b.ad)}</h1>
            <p className="bl-cumle">
              {b.ilSayisi > 1
                ? t('Türkiye’de {u} üniversitede, {i} şehirde okutuluyor.', { u: sayi(b.universiteSayisi), i: sayi(b.ilSayisi) })
                : t('Türkiye’de {u} üniversitede okutuluyor.', { u: sayi(b.universiteSayisi) })}
            </p>
            <ul className="rozetler" aria-label={t('Puan türü')}>
              {b.puanTurleri.map((pt) => (
                <li key={pt}>
                  {PT_ADI[pt]}
                </li>
              ))}
            </ul>
            <a className="bl-dis" href={YOK_ATLAS} target="_blank" rel="noopener noreferrer">
              {t('Bölüm hakkında ayrıntılı bilgi: YÖK Atlas')} <span aria-hidden="true">↗</span>
            </a>
          </div>
          <div className="bl-cta">
            <p>{t('Başarı sıran belli mi?')}</p>
            <Link className="btn pri" to={siraAdresi}>
              {t('Sıranla bu bölüme bak')} <span aria-hidden="true">→</span>
            </Link>
          </div>
        </header>

        <section className="kutucuklar dort" aria-label={t('Özet')}>
          <Kutucuk ikon="okul" deger={sayi(b.universiteSayisi)} etiket={t('üniversitede var')} />
          <Kutucuk ikon="harita" deger={sayi(b.ilSayisi)} etiket={t('şehirde okunuyor')} />
          <Kutucuk ikon="koltuk" deger={sayi(b.kontenjan)} etiket={t('kişilik toplam kontenjan')} />
          <Kutucuk
            ikon="para"
            deger={`${sayi(b.devlet)} / ${sayi(b.vakif)}`}
            etiket={t('devlet / vakıf programı')}
          />
        </section>

        <div className="iki-sutun">
          <SiraSeridi b={b} />
          <Istihdam b={b} />
        </div>

        <OkulListesi b={b} />

        <Kilitli
          baslik={t('Bu bölüm yıllar içinde nasıl değişti?')}
          aciklama={t('Bölümün dört yıllık eğilimi (taban sıra, kontenjan, doluluk) ve yorumumuz giriş yapınca açılır.')}
        >
          <Egilim b={b} />
        </Kilitli>

        <BenzerBolumler b={b} />

        <div className="eylemler">
          <Link className="btn pri" to={siraAdresi}>
            {t('Sıranla bu bölüme bak')}
          </Link>
          <Link className="btn alt" to={araAdresi}>
            <Ikon ad="ara" /> {t('Aramada listele')}
          </Link>
        </div>
        <p className="kaynak">{kaynakYazisi('YÖK Atlas, TÜİK', ORNEK_MOD || DOSYA_MOD ? 'TÜİK' : undefined)}</p>
      </main>
    </>
  );
}

/** Sıra aralıkları (üst sınırlar). Bir bölüm için yalnız programı olan ilk ve son aralık arası gösterilir. */
const SINIRLAR = [5_000, 10_000, 25_000, 50_000, 100_000, 250_000, 500_000];

/**
 * "Girmek için hangi sıra gerekir?": programlar son yılın taban sırasına göre aralıklara ayrılır, her aralıkta
 * kaç program olduğu yatay çubukla gösterilir (üstteki aralıklara girmek daha zor). Üstte en zor ve en kolay okul.
 */
function SiraSeridi({ b }: { b: BolumDetay }) {
  const ps = useMemo(() => b.programlar.filter((x): x is ProgramOzet & { tabanSira: number } => x.tabanSira !== null && x.tabanSira > 0).sort((a, c) => a.tabanSira - c.tabanSira), [b.programlar]);
  const dilimler = useMemo(() => {
    const l = [0, ...SINIRLAR].map((alt, i) => ({ alt, ust: SINIRLAR[i] ?? Infinity, n: 0 }));
    for (const x of ps) {
      const d = l.find((d) => x.tabanSira > d.alt && x.tabanSira <= d.ust);
      if (d) d.n++;
    }
    const ilk = l.findIndex((d) => d.n > 0);
    const son = l.length - 1 - [...l].reverse().findIndex((d) => d.n > 0);
    return ilk < 0 ? [] : l.slice(ilk, son + 1);
  }, [ps]);
  if (!ps.length) return null;
  const enCok = Math.max(...dilimler.map((d) => d.n));
  const zor = ps[0];
  const kolay = ps[ps.length - 1];
  const ad = (d: { alt: number; ust: number }) =>
    d.alt === 0 ? t('İlk {n}', { n: sayi(d.ust) }) : d.ust === Infinity ? t('{n} ve sonrası', { n: sayi(d.alt) }) : `${sayi(d.alt)} – ${sayi(d.ust)}`;

  return (
    <section className="kart" aria-labelledby="bl-sira-b">
      <h2 id="bl-sira-b">{t('Girmek için hangi sıra gerekir?')}</h2>
      {ps.length > 1 && (
        <div className="bl-uclar">
          <Link className="bl-uc zor" to={`/program/${zor.id}`}>
            <small>{t('Girmesi en zor')}</small>
            <b>{zor.universiteKisa}</b>
            <span className="num">{t('Taban sıra: {a}', { a: sayi(zor.tabanSira) })}</span>
          </Link>
          <Link className="bl-uc kolay" to={`/program/${kolay.id}`}>
            <small>{t('Girmesi en kolay')}</small>
            <b>{kolay.universiteKisa}</b>
            <span className="num">{t('Taban sıra: {a}', { a: sayi(kolay.tabanSira) })}</span>
          </Link>
        </div>
      )}
      <p className="kart-alt">{t('Programları geçen yılki taban sıralarına göre grupladık. Üstteki satırlara girmek daha zor.')}</p>
      <ul className="bl-dilimler">
        {dilimler.map((d) => (
          <li key={d.alt} className={d.n === enCok ? 'en' : undefined}>
            <span className="bl-dilim-ad num">{ad(d)}</span>
            <span className="bl-dilim-cubuk" aria-hidden="true">
              {d.n > 0 && <i style={{ width: `${(d.n / enCok) * 100}%` }} />}
            </span>
            <b className="num">{t('{n} program', { n: sayi(d.n) })}</b>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** TÜİK: mezunların istihdam oranı (son dört yıl) ve ilk işe girme süresi. */
function Istihdam({ b }: { b: BolumDetay }) {
  const ist = b.istihdam;
  const son = ist?.yillar[ist.yillar.length - 1];
  return (
    <section className="kart bl-ist" aria-labelledby="bl-ist-b">
      <h2 id="bl-ist-b">{t('Mezunlar iş buluyor mu?')}</h2>
      {!ist || !son ? (
        <p className="kart-alt">{t('TÜİK’te bu bölüm için henüz veri yok.')}</p>
      ) : (
        <>
          <p className="kart-alt">{t('Mezunların yüzde kaçı bir işte çalışıyor?')}</p>
          <div className="bl-ist-ust">
            <span className="bl-ist-buyuk">
              <b className="num">{yuzde(son.oran)}</b>
              <small>{t('{y} mezunları', { y: son.yil })}</small>
            </span>
            {ist.ilkIsAy !== null && (
              <span className="bl-ist-ay">
                <Ikon ad="grafik" />
                {t('İlk işini ortalama {n} ayda buluyor.', { n: ist.ilkIsAy })}
              </span>
            )}
          </div>
          <div className="bl-ist-cubuklar" role="img" aria-label={ist.yillar.map((y) => `${y.yil}: ${yuzde(y.oran)}`).join(', ')}>
            {ist.yillar.map((y, i) => (
              <span key={y.yil} className={i === ist.yillar.length - 1 ? 'son' : undefined}>
                <i style={{ height: `${y.oran}%` }}>
                  <b className="num">{yuzde(y.oran)}</b>
                </i>
                <small>{y.yil}</small>
              </span>
            ))}
          </div>
          <p className="kaynak">{kaynakYazisi(t('TÜİK, Yükseköğretim Mezunları İşgücü İstatistikleri'), ORNEK_MOD || DOSYA_MOD ? 'TÜİK' : undefined)}</p>
        </>
      )}
    </section>
  );
}

/** Harita + okul listesi. Haritada bir şehre dokununca liste o şehre süzülür. Seçimler adreste (?il=34&tur=Vakıf&dil=İngilizce&s=kolay). */
function OkulListesi({ b }: { b: BolumDetay }) {
  const [p, setP] = useSearchParams();
  const yonlendir = useNavigate();
  const il = Number(p.get('il')) || 0;
  const tur = p.get('tur') ?? '';
  const dil = p.get('dil') ?? '';
  const sirala = (p.get('s') as Siralama) || 'zor';
  const [goster, setGoster] = useState(SAYFA);
  useEffect(() => setGoster(SAYFA), [p]);

  const ayarla = (degisen: Record<string, string | number>) => {
    const yeni = new URLSearchParams(p);
    Object.entries(degisen).forEach(([k, v]) => (v ? yeni.set(k, String(v)) : yeni.delete(k)));
    setP(yeni, { replace: true });
  };

  const ilAdi = useMemo(() => new Map(b.programlar.map((x) => [x.il, x.ilAd])), [b.programlar]);
  const diller = useMemo(() => dilListesi(b.programlar), [b.programlar]);
  const dilSecenekleri: Secenek[] = useMemo(
    () => diller.map((d) => ({ deger: d, ad: t(d), ek: t('{n} program', { n: sayi(b.programlar.filter((x) => x.ogretimDili === d).length) }) })),
    [diller, b.programlar],
  );

  // Şehir dışındaki süzgeçler; harita bütün Türkiye'yi bunlara göre gösterir.
  const ilsiz = useMemo(() => b.programlar.filter((x) => (!tur || x.tur === tur) && (!dil || x.ogretimDili === dil)), [b.programlar, tur, dil]);
  const ilSayilari = useMemo(() => {
    const m: Record<number, number> = {};
    ilsiz.forEach((x) => (m[x.il] = (m[x.il] ?? 0) + 1));
    return m;
  }, [ilsiz]);
  const haritaVerisi = useMemo(() => {
    const unis = new Set(ilsiz.map((x) => x.universiteId));
    return { vals: ilSayilari, top: 5, lab: (v: number) => sayi(v), bld: (u: { id: number }) => unis.has(u.id) };
  }, [ilsiz, ilSayilari]);
  const enCokIller = useMemo(
    () =>
      Object.entries(ilSayilari)
        .map(([k, n]) => ({ plaka: Number(k), n }))
        .sort((a, c) => c.n - a.n)
        .slice(0, 6),
    [ilSayilari],
  );

  const liste = useMemo(() => {
    const l = ilsiz.filter((x) => !il || x.il === il);
    if (sirala === 'kolay') l.sort((a, c) => siraFarkiTers(a.tabanSira, c.tabanSira));
    else if (sirala === 'kontenjan') l.sort((a, c) => c.kontenjan - a.kontenjan);
    else if (sirala === 'sehir') l.sort((a, c) => a.ilAd.localeCompare(c.ilAd, 'tr') || siraFarki(a.tabanSira, c.tabanSira));
    else l.sort((a, c) => siraFarki(a.tabanSira, c.tabanSira));
    return l;
  }, [ilsiz, il, sirala]);
  const ikizler = useMemo(() => dilIkizleri(b.programlar), [b.programlar]);

  return (
    <section className="kart bl-okullar" aria-labelledby="bl-ok-b">
      <h2 id="bl-ok-b">{t('Hangi şehirlerde, hangi okullarda?')}</h2>
      <p className="kart-alt">{t('Şehir ne kadar yüksekse o kadar çok program var. Bir şehre dokun, liste o şehre göre süzülsün.')}</p>
      <Harita3B
        veri={haritaVerisi}
        etiket={t('{b} bölümünün okunduğu şehirler', { b: isim(b.ad) })}
        tip={(plaka) =>
          `<b>${esc(ilAdi.get(plaka) ?? '')}</b>${esc(t('{n} program', { n: sayi(ilSayilari[plaka] ?? 0) }))}<br><span class="tk">${esc(
            il === plaka ? t('Dokun: bütün şehirleri göster') : t('Dokun: listeyi bu şehre göre süz'),
          )}</span>`
        }
        onSec={(plaka) => {
          if (!ilSayilari[plaka]) return;
          ayarla({ il: il === plaka ? 0 : plaka });
          requestAnimationFrame(() => document.getElementById('bl-liste')?.scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'start' }));
        }}
        onUni={(id) => yonlendir(`/universite/${id}`)}
      />
      {enCokIller.length > 1 && (
        <div className="sira-iller" aria-label={t('En çok programı olan şehirler')}>
          <span className="sira-iller-lb">{t('En çok:')}</span>
          {enCokIller.map((x) => (
            <button key={x.plaka} type="button" aria-pressed={il === x.plaka} onClick={() => ayarla({ il: il === x.plaka ? 0 : x.plaka })}>
              {ilAdi.get(x.plaka)} <b className="num">{sayi(x.n)}</b>
            </button>
          ))}
        </div>
      )}

      <div className="bl-liste-suzgec" id="bl-liste">
        <div className="f">
          <span className="lb" id="bl-tur">
            {t('Üniversite')}
          </span>
          <div className="seg-kucuk" role="group" aria-labelledby="bl-tur">
            {[
              ['', 'Hepsi'],
              ['Devlet', 'Devlet'],
              ['Vakıf', 'Vakıf'],
            ].map(([v, ad]) => (
              <button key={ad} type="button" aria-pressed={tur === v} onClick={() => ayarla({ tur: v })}>
                {t(ad)}
              </button>
            ))}
          </div>
        </div>
        {diller.length > 1 && (
          <div className="f bl-dil">
            <label htmlFor="bl-dil">{t('Öğretim dili')}</label>
            <SecimKutusu id="bl-dil" secenekler={dilSecenekleri} deger={dil} onSec={(v) => ayarla({ dil: v })} yerTutucu={t('Tüm diller')} bosAd={t('Tüm diller')} />
          </div>
        )}
        <div className="f">
          <label htmlFor="bl-s">{t('Sırala')}</label>
          <div className="selw">
            <select id="bl-s" className="inp" value={sirala} onChange={(e) => ayarla({ s: e.target.value === 'zor' ? '' : e.target.value })}>
              <option value="zor">{t('Girmesi en zor önce')}</option>
              <option value="kolay">{t('Girmesi en kolay önce')}</option>
              <option value="kontenjan">{t('En çok kontenjan')}</option>
              <option value="sehir">{t('Şehre göre (A–Z)')}</option>
            </select>
          </div>
        </div>
      </div>

      <div className="bl-liste-bas">
        <h3 aria-live="polite">
          {t('{n} program', { n: sayi(liste.length) })}
          {il ? ` · ${ilAdi.get(il) ?? ''}` : ''}
        </h3>
        {il > 0 && (
          <button type="button" className="bl-temizle" onClick={() => ayarla({ il: 0 })}>
            {t('Bütün şehirler')} ×
          </button>
        )}
      </div>
      {liste.length === 0 ? (
        <p className="liste-bos">{t('Bu seçimle program yok. Bir seçeneği kaldır.')}</p>
      ) : (
        <ul className="bl-satirlar">
          {liste.slice(0, goster).map((x) => (
            <ProgramSatiri key={x.id} x={x} ikiz={ikizler.has(x.universiteId)} />
          ))}
        </ul>
      )}
      {liste.length > goster && (
        <div className="daha">
          <button type="button" className="btn alt" onClick={() => setGoster((g) => g + SAYFA)}>
            {t('Daha fazla göster')}
          </button>
          <span>{t('{n} programın {k} tanesi', { n: sayi(liste.length), k: sayi(goster) })}</span>
        </div>
      )}
    </section>
  );
}

function ProgramSatiri({ x, ikiz }: { x: ProgramOzet; ikiz: boolean }) {
  const dil = dilEtiketi(x.ogretimDili, ikiz, t);
  return (
    <li>
      <Link className="bl-satir" to={`/program/${x.id}`}>
        <span className="bl-satir-ad">
          <b>{x.universiteAd}</b>
          <small>
            {x.ilAd} · {t(x.tur)}
            {x.puanTuru === 'TYT' ? ` · ${t('2 yıllık önlisans')}` : ''}
            {x.burs ? ` · ${t(x.burs)}` : ''}
            {dil ? ` · ${dil}` : ''}
            {programEkleri(x.ad).map((e) => ` · ${t(e)}`).join('')}
          </small>
        </span>
        <span className="bl-satir-sayi">
          <b className="num">{sayi(x.tabanSira)}</b>
          <small>{t('taban sıra')}</small>
        </span>
        <span className="bl-satir-sayi">
          <b className="num">{puanYaz(x.tabanPuan)}</b>
          <small>{t('taban puan')}</small>
        </span>
        <span className="bl-satir-sayi">
          <b className="num">{sayi(x.kontenjan)}</b>
          <small>{t('kontenjan')}</small>
        </span>
      </Link>
    </li>
  );
}

function ortanca(l: number[]): number {
  if (!l.length) return 0;
  const s = [...l].sort((a, c) => a - c);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** Girişli: bölümün dört yılı. Her yıl programların ortanca taban sırası, toplam kontenjan ve yerleşen. */
function Egilim({ b }: { b: BolumDetay }) {
  const r = useRenkler();
  const yillar = useMemo(() => {
    const m = new Map<number, { tb: number[]; k: number | null; y: number }>();
    for (const x of b.programlar) {
      for (const y of b.yillar.get(x.id) ?? []) {
        const o = m.get(y.yil) ?? { tb: [], k: null, y: 0 };
        if (y.tabanSira !== null && y.tabanSira > 0) o.tb.push(y.tabanSira);
        // Geçmiş yılların kontenjanı bilinmiyor (null); o yılın sütunu boş kalır.
        if (y.kontenjan !== null) o.k = (o.k ?? 0) + y.kontenjan;
        o.y += y.yerlesen;
        m.set(y.yil, o);
      }
    }
    return [...m]
      .sort((a, c) => a[0] - c[0])
      .map(([yil, o]) => ({ yil, orta: o.tb.length ? Math.round(ortanca(o.tb) / 10) * 10 : null, kontenjan: o.k, yerlesen: o.y }));
  }, [b]);

  const siraAyar = useMemo(
    () => ({
      ...temelAyarlar(r),
      tooltip: { ...(temelAyarlar(r).tooltip as object), trigger: 'axis', axisPointer: { type: 'line' }, valueFormatter: (v: number) => sayi(v) },
      xAxis: { type: 'category', data: yillar.map((y) => String(y.yil)), ...eksenStili(r), splitLine: { show: false } },
      yAxis: { type: 'value', scale: true, ...eksenStili(r), axisLabel: { ...eksenStili(r).axisLabel, formatter: (v: number) => sayi(v) } },
      series: [
        {
          name: t('Ortanca taban sıra'),
          type: 'line',
          data: yillar.map((y) => y.orta),
          connectNulls: true,
          symbolSize: 10,
          lineStyle: { width: 3, color: r.blue },
          itemStyle: { color: r.blue },
          label: { show: true, position: 'top', color: r.ink, fontWeight: 700, formatter: (o: { value: number }) => sayi(o.value) },
        },
      ],
    }),
    [yillar, r],
  );
  const kontAyar = useMemo(
    () => ({
      ...temelAyarlar(r),
      tooltip: { ...(temelAyarlar(r).tooltip as object), valueFormatter: (v: number) => sayi(v) },
      legend: { top: 0, left: 0, textStyle: { color: r.ink, fontSize: 13 }, itemWidth: 16, itemHeight: 12 },
      xAxis: { type: 'category', data: yillar.map((y) => String(y.yil)), ...eksenStili(r), splitLine: { show: false } },
      yAxis: { type: 'value', ...eksenStili(r), axisLabel: { ...eksenStili(r).axisLabel, formatter: (v: number) => sayi(v) } },
      series: [
        {
          name: t('Kontenjan'),
          type: 'bar',
          barMaxWidth: 48,
          barGap: '-100%',
          z: 1,
          data: yillar.map((y) => y.kontenjan),
          itemStyle: { color: 'transparent', borderColor: r.blue, borderWidth: 2, borderRadius: [4, 4, 0, 0] },
        },
        {
          name: t('Yerleşen'),
          type: 'bar',
          barMaxWidth: 48,
          z: 2,
          data: yillar.map((y) => y.yerlesen),
          itemStyle: { color: r.blue, borderRadius: [4, 4, 0, 0], borderColor: r.card, borderWidth: 2 },
        },
      ],
    }),
    [yillar, r],
  );

  // Hiçbir programı taban sıra vermeyen yıl (ör. YÖK Atlas o yıl sıra açıklamadı) çizgide boş kalır; 0 sayılmaz.
  const sirali = yillar.filter((y): y is typeof y & { orta: number } => y.orta !== null);
  const ilk = sirali[0];
  const son = sirali[sirali.length - 1];
  const sonYil = yillar[yillar.length - 1];
  if (!ilk || !son || !sonYil) return null;
  const degisim = ilk.orta ? (son.orta - ilk.orta) / ilk.orta : 0;
  const doluluk = sonYil.kontenjan ? Math.min(1, sonYil.yerlesen / sonYil.kontenjan) : null;
  const yorum =
    degisim < -0.04
      ? t('Son dört yılda bu bölüme girmek zorlaştı: ortanca taban sıra {a} → {b}.', { a: sayi(ilk.orta), b: sayi(son.orta) })
      : degisim > 0.04
        ? t('Son dört yılda bu bölüme girmek kolaylaştı: ortanca taban sıra {a} → {b}.', { a: sayi(ilk.orta), b: sayi(son.orta) })
        : t('Son dört yılda bu bölüme girmek pek değişmedi: ortanca taban sıra {a} → {b}.', { a: sayi(ilk.orta), b: sayi(son.orta) });

  return (
    <section className="kart" aria-labelledby="bl-eg-b">
      <h2 id="bl-eg-b">{t('Bu bölüm yıllar içinde nasıl değişti?')}</h2>
      <p className="bl-yorum">
        {yorum}{' '}
        {doluluk !== null && t('{y} yılında kontenjanın %{d} kadarı doldu.', { y: sonYil.yil, d: Math.round(doluluk * 100) })}
      </p>
      <div className="iki-sutun">
        <div>
          <h3 className="bl-alt-b">{t('Ortanca taban sıra')}</h3>
          <p className="kart-alt">{t('Bütün okulların ortası. Sayı küçüldükçe girmek zorlaşır.')}</p>
          <Grafik ayarlar={siraAyar} yukseklik={260} etiket={t('Ortanca taban sıra: {v}', { v: yillar.map((y) => `${y.yil} ${y.orta === null ? '–' : sayi(y.orta)}`).join(', ') })} />
        </div>
        <div>
          <h3 className="bl-alt-b">{t('Kontenjan ve yerleşen')}</h3>
          <p className="kart-alt">{t('Çerçeve kontenjanı, dolu çubuk yerleşen öğrenciyi gösterir.')}</p>
          <Grafik ayarlar={kontAyar} yukseklik={260} etiket={t('Kontenjan ve yerleşen, bütün okulların toplamı')} />
        </div>
      </div>
    </section>
  );
}

/** Aynı gruptaki başka bölümler. */
function BenzerBolumler({ b }: { b: BolumDetay }) {
  const { veri } = useVeri(bolumleriGetir, []);
  const benzer = useMemo(
    () =>
      (veri ?? [])
        .filter((x) => x.gruplar.includes(b.grup) && x.slug !== b.slug)
        .sort((a, c) => c.universiteSayisi - a.universiteSayisi)
        .slice(0, 8),
    [veri, b.grup, b.slug],
  );
  if (!benzer.length) return null;
  return (
    <section className="kart" aria-labelledby="bl-bz-b">
      <h2 id="bl-bz-b">{t('Benzer bölümler')}</h2>
      <ul className="bl-benzer">
        {benzer.map((x) => (
          <li key={x.slug}>
            <Link to={`/bolum/${x.slug}`}>
              {isim(x.ad)} <small className="num">{t('{n} okul', { n: sayi(x.universiteSayisi) })}</small>
            </Link>
          </li>
        ))}
        <li>
          <Link className="hepsi" to={`/bolumler?g=${b.grup}`}>
            {t('{g} grubunun hepsi', { g: t(GRUP.get(b.grup)!.ad) })} →
          </Link>
        </li>
      </ul>
    </section>
  );
}
