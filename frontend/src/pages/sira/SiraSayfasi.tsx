import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { illeriGetir, siraVerisiGetir } from '../../api/katalog';
import { Harita3B } from '../../components/Harita3B';
import { SecimKutusu, type Secenek } from '../../components/SecimKutusu';
import { Secilenler } from '../../components/Secilenler';
import { SiteBasligi } from '../../components/SiteBasligi';
import { ILM, km as kmHesapla } from '../../data/ornek/uret.js';
import { PT_ADI, PUAN_TURLERI } from '../../data/sabitler';
import type { ProgramOzet, PuanTuru, YilVerisi } from '../../data/tipler';
import { useVeri } from '../../data/useVeri';
import { DIL, sayi, t, isim } from '../../i18n';
import { SANS_CIZIMLERI, SANS_ISARETI } from '../../lib/sansCizimleri';
import { RAHAT_PAY, sansGrubu, ZOR_PAY } from '../../lib/sansTahmini';
import { dilListesi, sayiOku } from '../../lib/metin';
import { siraFarki, siraFarkiTers } from '../../lib/sira';

const GRUPLAR = [
  { k: 'ok', ad: 'Rahat', d: 'Büyük ihtimalle girersin.' },
  { k: 'mid', ad: 'Sınırda', d: 'Şansın yarı yarıya.' },
  { k: 'hard', ad: 'Zor', d: 'Biraz şans gerekir, yine de dene.' },
] as const;
/** Burs / ücret seçenekleri: adresteki kısa ad → programın durumu. */
const BURSLAR = [
  { k: 'dv', ad: 'Ücretsiz (devlet)', uyar: (x: ProgramOzet) => x.tur === 'Devlet' },
  { k: 'tam', ad: 'Tam burslu', uyar: (x: ProgramOzet) => x.burs === 'Tam burslu' },
  { k: 'y50', ad: '%50 indirimli', uyar: (x: ProgramOzet) => x.burs === '%50 indirimli' },
  { k: 'y25', ad: '%25 indirimli', uyar: (x: ProgramOzet) => x.burs === '%25 indirimli' },
  { k: 'ucr', ad: 'Ücretli', uyar: (x: ProgramOzet) => x.burs === 'Ücretli' },
] as const;
const SAYFA = 12;
const ORNEK_SIRA = 85000;
const RM = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

interface Satir {
  x: ProgramOzet;
  yillar: YilVerisi[];
  km: number | null;
}

/** İl merkezleri arası kuş uçuşu uzaklık (il merkezi koordinatları sabit veridir). */
function ilUzakligi(a: number, b: number): number | null {
  if (!ILM[a] || !ILM[b]) return null;
  return Math.round(kmHesapla(ILM[a], ILM[b]));
}

/**
 * /sira: "Sıram var". Kullanıcı başarı sırasını, puan türünü, isterse bölümü ve üniversite türünü seçer;
 * "Daha fazla seçenek"te okumak istediği şehirleri (birden çok) ve yaşadığı şehri.
 * Üstte KESİN BİLGİ (yalnız süzgeç), altta TAHMİN (Rahat / Sınırda / Zor, src/lib/sansTahmini.ts).
 * "Daha fazla seçenek"te ayrıca burs / ücret (birden çok) ve öğretim dili.
 * Herkese açık; seçimler adres çubuğunda (?s=85000&pt=SAY&b=Tıp&b=Eczacılık&tur=Devlet&il=34,6&ev=55&burs=tam,y50&dil=İngilizce&g=0).
 */
export function SiraSayfasi() {
  const [p, setP] = useSearchParams();
  const yonlendir = useNavigate();
  const sira = sayiOku(p.get('s'));
  const pt = (PUAN_TURLERI.includes(p.get('pt') as PuanTuru) ? p.get('pt') : 'SAY') as PuanTuru;
  const ev = Number(p.get('ev')) || 0;
  const ilMetni = p.get('il') ?? '';
  const iller = useMemo(() => ilMetni.split(',').map(Number).filter((x) => x > 0), [ilMetni]);
  const bolumMetni = p.getAll('b').join('\n');
  const bolumler = useMemo(() => (bolumMetni ? bolumMetni.split('\n') : []), [bolumMetni]);
  const bolumSecili = useMemo(() => new Set(bolumler), [bolumler]);
  const tur = p.get('tur') ?? '';
  const bursMetni = p.get('burs') ?? '';
  const burslar = useMemo(() => bursMetni.split(',').filter((k) => BURSLAR.some((b) => b.k === k)), [bursMetni]);
  const dil = p.get('dil') ?? '';
  const grup = Math.min(2, Math.max(0, Number(p.get('g')) || 0));

  const [yazi, setYazi] = useState(sira ? sayi(sira) : '');
  const [hata, setHata] = useState(false);
  const [goster, setGoster] = useState(SAYFA);
  const ekSayisi = iller.length + (ev ? 1 : 0) + burslar.length + (dil ? 1 : 0);
  const [ekAcik, setEkAcik] = useState(ekSayisi > 0);
  useEffect(() => setYazi(sira ? sayi(sira) : ''), [sira]);
  useEffect(() => setGoster(SAYFA), [p]);
  useEffect(() => {
    document.title = `${t('Sıranla bak')} · ÜniRota`;
    return () => {
      document.title = 'ÜniRota';
    };
  }, []);

  const veri = useVeri(() => siraVerisiGetir(pt), [pt]);
  const ilVerisi = useVeri(illeriGetir, []);
  const ilAdi = useMemo(() => new Map((ilVerisi.veri ?? []).map((x) => [x.plaka, x.ad])), [ilVerisi.veri]);
  const ilSecenekleri: Secenek[] = useMemo(
    () =>
      (ilVerisi.veri ?? [])
        .slice()
        .sort((a, b) => a.ad.localeCompare(b.ad, 'tr'))
        .map((x) => ({ deger: String(x.plaka), ad: x.ad })),
    [ilVerisi.veri],
  );
  const bolumSecenekleri: Secenek[] = useMemo(() => {
    const say = new Map<string, number>();
    for (const x of veri.veri?.programlar ?? []) say.set(x.bolum, (say.get(x.bolum) ?? 0) + 1);
    return [...say.entries()]
      .map(([ad, n]) => ({ deger: ad, ad: isim(ad), ek: t('{n} okul', { n: sayi(n) }) }))
      .sort((a, b) => a.ad.localeCompare(b.ad, DIL === 'en' ? 'en' : 'tr'));
  }, [veri.veri]);

  // Öğretim dilleri veriden gelir (Türkçe, İngilizce, Almanca, Fransızca ...); yanında program sayısı.
  const dilSecenekleri: Secenek[] = useMemo(() => {
    const ps = veri.veri?.programlar ?? [];
    return dilListesi(ps).map((d) => ({ deger: d, ad: t(d), ek: t('{n} program', { n: sayi(ps.filter((x) => x.ogretimDili === d).length) }) }));
  }, [veri.veri]);

  function ayarla(degerler: Record<string, string | number | null>) {
    const yeni = new URLSearchParams(p);
    for (const [k, v] of Object.entries(degerler)) {
      if (v === null || v === '' || v === 0) yeni.delete(k);
      else yeni.set(k, String(v));
    }
    setP(yeni, { replace: true });
  }
  const illeriAyarla = (l: number[]) => ayarla({ il: l.join(',') });
  /** Bölümler adreste ayrı ayrı durur (?b=Tıp&b=Eczacılık); adlarda virgül olabilir. */
  function bolumleriAyarla(l: string[]) {
    const yeni = new URLSearchParams(p);
    yeni.delete('b');
    l.forEach((b) => yeni.append('b', b));
    setP(yeni, { replace: true });
  }
  const bolumDegistir = (b: string) => bolumleriAyarla(bolumSecili.has(b) ? bolumler.filter((x) => x !== b) : [...bolumler, b]);
  const ilDegistir = (plaka: number) => illeriAyarla(iller.includes(plaka) ? iller.filter((x) => x !== plaka) : [...iller, plaka]);

  // Puan türü değişince o türde olmayan bölüm seçimleri kalkar.
  useEffect(() => {
    if (!bolumler.length || !veri.veri) return;
    const var_ = new Set(veri.veri.programlar.map((x) => x.bolum));
    const kalan = bolumler.filter((b) => var_.has(b));
    if (kalan.length !== bolumler.length) bolumleriAyarla(kalan);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [veri.veri]);

  function gonder(e?: FormEvent, ornek?: number) {
    e?.preventDefault();
    const s = ornek ?? sayiOku(yazi);
    if (!s) {
      setHata(true);
      document.getElementById('sira-s')?.focus();
      return;
    }
    setHata(false);
    ayarla({ s, g: null });
    requestAnimationFrame(() => {
      document.getElementById('sira-sonuc')?.scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'start' });
    });
  }

  // Objektif süzgeç (bölüm, tür). Şehir süzgeci en son uygulanır ki harita bütün Türkiye'yi gösterebilsin.
  const ilsiz = useMemo(
    () =>
      (veri.veri?.programlar ?? []).filter(
        (x) =>
          (!tur || x.tur === tur) &&
          (!bolumler.length || bolumSecili.has(x.bolum)) &&
          (!dil || x.ogretimDili === dil) &&
          (!burslar.length || BURSLAR.some((b) => burslar.includes(b.k) && b.uyar(x))),
      ),
    [veri.veri, tur, bolumler, bolumSecili, dil, burslar],
  );
  const ilSecili = useMemo(() => new Set(iller), [iller]);
  const ilGizle = useMemo(() => new Set(iller.map(String)), [iller]);
  const suzulmus = useMemo(() => (iller.length ? ilsiz.filter((x) => ilSecili.has(x.il)) : ilsiz), [ilsiz, iller, ilSecili]);

  // Kesin bilgi: son yılın taban sırası senin sırandan büyük ya da eşit olan programlar.
  const kesinSayi = useMemo(() => (sira ? suzulmus.filter((x) => x.tabanSira !== null && x.tabanSira >= sira).length : 0), [suzulmus, sira]);

  // Tahmin: üç grup.
  const tumGruplar = useMemo(() => {
    const g: Satir[][] = [[], [], []];
    if (!sira || !veri.veri) return g;
    for (const x of ilsiz) {
      const yillar = veri.veri.yillar.get(x.id) ?? [];
      const k = sansGrubu(sira, x.tabanSira, yillar);
      if (k >= 0) g[k].push({ x, yillar, km: ev ? ilUzakligi(ev, x.il) : null });
    }
    g[0].sort((a, b) => siraFarki(a.x.tabanSira, b.x.tabanSira));
    g[1].sort((a, b) => siraFarki(a.x.tabanSira, b.x.tabanSira));
    // Zor: girmesi en olası olan önce.
    g[2].sort((a, b) => siraFarkiTers(a.x.tabanSira, b.x.tabanSira));
    return g;
  }, [ilsiz, sira, veri.veri, ev]);
  const gruplar = useMemo(
    () => (iller.length ? tumGruplar.map((l) => l.filter((s) => ilSecili.has(s.x.il))) : tumGruplar),
    [tumGruplar, iller, ilSecili],
  );

  // Harita: Rahat + Sınırda programların il dağılımı (Zor seçiliyse Zor'unkiler).
  const haritaSayilari = useMemo(() => {
    const m: Record<number, number> = {};
    const kaynak = grup === 2 ? tumGruplar[2] : tumGruplar[0].concat(tumGruplar[1]);
    for (const s of kaynak) m[s.x.il] = (m[s.x.il] ?? 0) + 1;
    return m;
  }, [tumGruplar, grup]);
  const haritaVerisi = useMemo(() => {
    const unis = new Set((grup === 2 ? tumGruplar[2] : tumGruplar[0].concat(tumGruplar[1])).map((s) => s.x.universiteId));
    return { vals: haritaSayilari, top: 5, lab: (v: number) => sayi(v), bld: (u: { id: number }) => unis.has(u.id) };
  }, [haritaSayilari, tumGruplar, grup]);
  const enCokIller = useMemo(
    () =>
      Object.entries(haritaSayilari)
        .map(([plaka, n]) => ({ plaka: Number(plaka), n }))
        .sort((a, b) => b.n - a.n)
        .slice(0, 6),
    [haritaSayilari],
  );

  const liste = gruplar[grup];
  const sonYil = veri.veri ? Math.max(0, ...[...veri.veri.yillar.values()].flatMap((l) => l.map((y) => y.yil))) || null : null;
  const araAdresi = `/ara?${new URLSearchParams(
    Object.entries({
      pt,
      min: sira ? String(sira) : '',
      il: iller.length === 1 ? String(iller[0]) : '',
      tur,
      q: bolumler.length === 1 ? t(bolumler[0]) : '',
      dil,
      burs: burslar.length === 1 && burslar[0] !== 'dv' ? BURSLAR.find((b) => b.k === burslar[0])!.ad : '',
    }).filter(
      ([, v]) => v,
    ) as [string, string][],
  )}`;
  const ilListesiMetni = iller.map((x) => ilAdi.get(x) ?? x).join(', ');

  return (
    <>
      <SiteBasligi />
      <main className="sayfa sira">
        <header className="sira-bas">
          <div>
            <h1>{t('Sıranla bak')}</h1>
            <p>{t('Başarı sıranı yaz, hangi programlara girebileceğini birlikte görelim.')}</p>
          </div>
          <div className="sira-bas-sanat" aria-hidden="true">
            {GRUPLAR.map((g, i) => (
              <span key={g.k} className={`tzt ${g.k}`}>
                <span className="art" dangerouslySetInnerHTML={{ __html: SANS_CIZIMLERI[i] }} />
              </span>
            ))}
          </div>
        </header>

        <form className="sira-form" onSubmit={gonder} autoComplete="off" noValidate>
          <div className="sira-ana">
            <div className="f sira-sira-alan">
              <label htmlFor="sira-s">{t('Başarı sıran')}</label>
              <input
                id="sira-s"
                className="inp num sira-kutu"
                inputMode="numeric"
                placeholder={t('Örneğin {n}', { n: sayi(ORNEK_SIRA) })}
                value={yazi}
                aria-invalid={hata || undefined}
                aria-describedby={hata ? 'sira-hata' : undefined}
                onChange={(e) => {
                  const v = sayiOku(e.target.value);
                  setYazi(v === null ? '' : sayi(Math.min(v, 9_999_999)));
                  setHata(false);
                }}
              />
            </div>
            <div className="f sira-pt-alan">
              <span className="lb" id="sira-pt">
                {t('Puan türü')}
              </span>
              <div className="seg seg-pt" role="group" aria-labelledby="sira-pt">
                {PUAN_TURLERI.map((x) => (
                  <button key={x} type="button" aria-pressed={pt === x} onClick={() => ayarla({ pt: x === 'SAY' ? null : x })}>
                    <span>{PT_ADI[x]}</span>
                  </button>
                ))}
              </div>
            </div>
            <button className="btn pri go" type="submit">
              {t('Göster')}{' '}
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M3 12.5L21 4L15.5 20.5L11.5 15.5Z" fill="currentColor" />
              </svg>
            </button>
          </div>
          <div className="sira-ikinci">
            <div className="f">
              <label htmlFor="sira-b">{t('Bölümler')}</label>
              <SecimKutusu
                id="sira-b"
                secenekler={bolumSecenekleri}
                deger=""
                onSec={(v) => v && bolumleriAyarla([...bolumler, v])}
                yerTutucu={bolumler.length ? t('Bir bölüm daha ekle') : t('Tüm bölümler')}
                gizle={bolumSecili}
                temizlenir={false}
              />
              <Secilenler
                etiket={t('Seçtiğin bölümler')}
                ogeler={bolumler.map((b) => ({ k: b, ad: t(b) }))}
                cikar={bolumDegistir}
                temizle={() => bolumleriAyarla([])}
              />
              {!bolumler.length && <small className="sira-not">{t('Birden çok bölüm seçebilirsin.')}</small>}
            </div>
            <div className="f">
              <span className="lb" id="sira-tur">
                {t('Üniversite')}
              </span>
              <div className="seg s3" role="group" aria-labelledby="sira-tur">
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
          </div>
          {hata && (
            <p id="sira-hata" className="sira-hata" role="alert">
              {t('Başarı sıranı yaz. Örneğin 85.000')}
            </p>
          )}
          {!sira && (
            <button type="button" className="sira-ornek" onClick={() => gonder(undefined, ORNEK_SIRA)}>
              {t('Sıran yok mu? {n}. sırayla örnek göster', { n: sayi(ORNEK_SIRA) })}
            </button>
          )}

          <button type="button" className="sira-ek-dugme" aria-expanded={ekAcik} aria-controls="sira-ek" onClick={() => setEkAcik(!ekAcik)}>
            <span aria-hidden="true">{ekAcik ? '−' : '+'}</span> {t('Daha fazla seçenek')}
            {ekSayisi > 0 && <span className="sira-ek-sayi">{ekSayisi}</span>}
          </button>
          <div id="sira-ek" className="sira-ek" hidden={!ekAcik}>
            <div className="f sira-iller-sec">
              <label htmlFor="sira-il">{t('Okumak istediğin şehirler')}</label>
              <SecimKutusu
                id="sira-il"
                secenekler={ilSecenekleri}
                deger=""
                onSec={(v) => v && illeriAyarla([...iller, Number(v)])}
                yerTutucu={iller.length ? t('Bir şehir daha ekle') : t('Tüm şehirler')}
                gizle={ilGizle}
                temizlenir={false}
              />
              <Secilenler
                etiket={t('Seçtiğin şehirler')}
                ogeler={iller.map((x) => ({ k: String(x), ad: ilAdi.get(x) ?? String(x) }))}
                cikar={(k) => ilDegistir(Number(k))}
                temizle={() => illeriAyarla([])}
              />
              {!iller.length && <small className="sira-not">{t('Birden çok şehir seçebilirsin. Haritadaki şehirlere dokunarak da ekleyebilirsin.')}</small>}
            </div>
            <div className="f">
              <label htmlFor="sira-ev">{t('Şu an yaşadığın şehir')}</label>
              <SecimKutusu
                id="sira-ev"
                secenekler={ilSecenekleri}
                deger={ev ? String(ev) : ''}
                onSec={(v) => ayarla({ ev: v })}
                yerTutucu={t('Seçmedim')}
                bosAd={t('Seçmedim')}
              />
              <small className="sira-not">{t('Seçersen her programın uzaklığını yazarız.')}</small>
            </div>
            <div className="f">
              <span className="lb" id="sira-burs">
                {t('Burs / ücret')}
              </span>
              <div className="sira-cipler" role="group" aria-labelledby="sira-burs">
                {BURSLAR.map((b) => (
                  <button
                    key={b.k}
                    type="button"
                    aria-pressed={burslar.includes(b.k)}
                    onClick={() => ayarla({ burs: (burslar.includes(b.k) ? burslar.filter((k) => k !== b.k) : [...burslar, b.k]).join(',') })}
                  >
                    {t(b.ad)}
                  </button>
                ))}
              </div>
              <small className="sira-not">{t('Birden çok seçebilirsin. Hiçbiri seçili değilse hepsi gösterilir.')}</small>
            </div>
            <div className="f">
              <label htmlFor="sira-dil">{t('Öğretim dili')}</label>
              <SecimKutusu
                id="sira-dil"
                secenekler={dilSecenekleri}
                deger={dil}
                onSec={(v) => ayarla({ dil: v })}
                yerTutucu={t('Tüm diller')}
                bosAd={t('Tüm diller')}
              />
            </div>
          </div>
        </form>

        {!sira && <EnZorProgramlar programlar={suzulmus} pt={pt} yukleniyor={veri.yukleniyor} />}

        {sira && (
          <div id="sira-sonuc" className="sira-sonuc">
            {veri.yukleniyor ? (
              <p className="bos-durum">{t('Yükleniyor…')}</p>
            ) : (
              <>
                {/* KESİN BİLGİ: yalnız süzgeç, yorum yok. */}
                <section className="sira-kesin" aria-labelledby="sira-kesin-b">
                  <span className="sira-etiket veri">{t('Veri')}</span>
                  <h2 id="sira-kesin-b">
                    {t('{y} yılında {s}. sıra ile {n} programa yerleşilebiliyordu.', {
                      y: sonYil ?? '',
                      s: sayi(sira),
                      n: sayi(kesinSayi),
                    })}
                  </h2>
                  <p>
                    {t('{pt} puanıyla, taban sırası senin sırandan büyük olan programlar.', { pt: PT_ADI[pt] })}
                        {bolumler.length ? ' ' + t('Bölüm: {b}.', { b: bolumler.map((b) => t(b)).join(', ') }) : ''}
                    {iller.length ? ' ' + t('Şehir: {il}.', { il: ilListesiMetni }) : ''}
                  </p>
                  <Link className="btn alt kucuk" to={araAdresi}>
                    {t('Hepsini listede gör')} <span aria-hidden="true">→</span>
                  </Link>
                </section>

                {/* TAHMİN: bizim yorumumuz. */}
                <section className="sira-tahmin" aria-labelledby="sira-tahmin-b">
                  <div className="sira-tahmin-bas">
                    <span className="sira-etiket tahmin">{t('Tahmin')}</span>
                    <h2 id="sira-tahmin-b">{t('Şansın ne?')}</h2>
                    <p>{t('Bu bizim tahminimiz, kesin sonuç değil. Taban sıraları her yıl değişir.')}</p>
                  </div>

                  <div className="chance play" role="tablist" aria-label={t('Şans grupları')}>
                    {GRUPLAR.map((g, i) => (
                      <button
                        key={g.k}
                        type="button"
                        role="tab"
                        className={`cc ${g.k}`}
                        id={`sira-g${i}`}
                        aria-selected={grup === i}
                        aria-controls="sira-liste"
                        tabIndex={grup === i ? 0 : -1}
                        onClick={() => ayarla({ g: i })}
                        onKeyDown={(e) => {
                          const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
                          if (!d) return;
                          e.preventDefault();
                          const yeni = (grup + d + 3) % 3;
                          ayarla({ g: yeni });
                          document.getElementById(`sira-g${yeni}`)?.focus();
                        }}
                      >
                        <span className="art" dangerouslySetInnerHTML={{ __html: SANS_CIZIMLERI[i] }} />
                        <span className="tx">
                          <span className="n num">{sayi(gruplar[i].length)}</span>
                          <span className="w">
                            <Isaret i={i} />
                            {t(g.ad)}
                          </span>
                          <span className="d">{t(g.d)}</span>
                        </span>
                      </button>
                    ))}
                  </div>

                  <div className="sira-harita">
                    <div className="sira-harita-bas">
                      <h3>{grup === 2 ? t('Zor programlar hangi şehirlerde?') : t('Girebileceğin programlar hangi şehirlerde?')}</h3>
                      <p>{t('Şehir ne kadar yüksekse o kadar çok program var. Bir şehre dokun, tercihlerine eklensin.')}</p>
                    </div>
                    <Harita3B
                      veri={haritaVerisi}
                      etiket={t('Sıranla girebileceğin programların olduğu şehirler')}
                      tip={(plaka) =>
                        `<b>${esc(ilAdi.get(plaka) ?? '')}</b>${esc(grup === 2 ? t('Zor') : t('Rahat ya da Sınırda'))}: <strong>${esc(
                          t('{n} program', { n: sayi(haritaSayilari[plaka] ?? 0) }),
                        )}</strong><br><span class="tk">${esc(ilSecili.has(plaka) ? t('Dokun: tercihlerinden çıkar') : t('Dokun: tercihlerine ekle'))}</span>`
                      }
                      onSec={(plaka) => {
                        ilDegistir(plaka);
                        setEkAcik(true);
                      }}
                      onUni={(id) => yonlendir(`/universite/${id}`)}
                    />
                    {enCokIller.length > 0 && (
                      <div className="sira-iller" aria-label={t('En çok seçenek olan şehirler')}>
                        <span className="sira-iller-lb">{t('En çok seçenek:')}</span>
                        {enCokIller.map((x) => (
                          <button key={x.plaka} type="button" aria-pressed={ilSecili.has(x.plaka)} onClick={() => ilDegistir(x.plaka)}>
                            {ilAdi.get(x.plaka) ?? x.plaka} <b className="num">{sayi(x.n)}</b>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="list" id="sira-liste" role="tabpanel" aria-labelledby={`sira-g${grup}`}>
                    <div className="lhead sira-lhead">
                      <h3>
                        {t('{g}: {n} program', { g: t(GRUPLAR[grup].ad), n: sayi(liste.length) })}
                        {iller.length ? ` · ${ilListesiMetni}` : ''}
                      </h3>
                      <div className="sira-grup-sec" role="group" aria-label={t('Hangi grubu görmek istersin?')}>
                        {GRUPLAR.map((g, i) => (
                          <button key={g.k} type="button" className={g.k} aria-pressed={grup === i} onClick={() => ayarla({ g: i })}>
                            <Isaret i={i} />
                            {t(g.ad)} <span className="num">{sayi(gruplar[i].length)}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                    {liste.length === 0 ? (
                      <div className="bos-durum">
                        <p>{t('Bu grupta program yok. Başka bir gruba bak ya da bir seçeneği kaldır.')}</p>
                      </div>
                    ) : (
                      <div className="sira-kartlar">
                        {liste.slice(0, goster).map((s, i) => (
                          <ProgramKarti key={s.x.id} s={s} grup={grup} sira={sira} sirasi={i} />
                        ))}
                      </div>
                    )}
                    {liste.length > goster && (
                      <div className="lmore">
                        <button type="button" className="btn alt" onClick={() => setGoster(goster + SAYFA)}>
                          {t('Daha fazla göster')}
                        </button>
                        <span>{t('{n} programın {k} tanesi', { n: sayi(liste.length), k: sayi(goster) })}</span>
                      </div>
                    )}
                  </div>

                  <details className="sira-nasil">
                    <summary>{t('Nasıl hesaplıyoruz?')}</summary>
                    <ul>
                      <li>
                        <b>{t('Rahat')}:</b>{' '}
                        {t('sıran son yılın taban sırasından en az %{r} daha iyi ve son dört yılın hepsinde taban sırasından daha iyi.', {
                          r: RAHAT_PAY * 100,
                        })}
                      </li>
                      <li>
                        <b>{t('Sınırda')}:</b> {t('sıran son yılın taban sırasından iyi, ama fark az ya da bazı yıllarda bu sıra yetmemiş.')}
                      </li>
                      <li>
                        <b>{t('Zor')}:</b> {t('sıran son yılın taban sırasından en fazla %{z} geride.', { z: ZOR_PAY * 100 })}
                      </li>
                    </ul>
                    <p>
                      {t(
                        'Kontenjan, tercih eden sayısı ve sınavın zorluğu her yıl değiştiği için bu yalnız bir tahmindir. Tercih yapmadan önce ÖSYM kılavuzuna ve YÖK Atlas’a mutlaka bak.',
                      )}
                    </p>
                  </details>
                </section>
              </>
            )}
          </div>
        )}
      </main>
    </>
  );
}

/** Seçilenler: her biri çıkarılabilen hap; birden çoksa "Hepsini kaldır". */
function Isaret({ i }: { i: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={3}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: SANS_ISARETI[i] }}
    />
  );
}

const SINIF = ['ok', 'mid', 'hard'];

/**
 * Bir program kartı. Ortada "pist": kâğıt uçak sensin, bayrak son yılın taban sırası (çizgi).
 * Uçak sağa doğru uçar; bayrağı geçtiyse (sağındaysa) bu sıra geçen yıl yeterdi. Uçak hep ortada durur,
 * bayrak farka göre sola ya da sağa kayar (kesin fark sağ üstte sayıyla yazıyor).
 * Altta son yılların her biri için "bu sıra o yıl yeter miydi?" işaretleri.
 */
function ProgramKarti({ s, grup, sira, sirasi }: { s: Satir; grup: number; sira: number; sirasi: number }) {
  const { x, yillar, km } = s;
  // Kartlar yalnız taban sırası olan programlar için çizilir (sansGrubu sırasızları ayıklar).
  const taban = x.tabanSira ?? sira;
  const fark = taban - sira;
  const tutan = yillar.filter((y) => y.tabanSira !== null && y.tabanSira > 0 && sira <= y.tabanSira).length;
  const oran = taban / sira - 1;
  const kayma = fark === 0 ? 0 : Math.min(40, 9 + Math.abs(oran) * 240) * Math.sign(oran);
  const bayrak = 55 - kayma;
  const ucak = 55;
  return (
    <Link className={`sira-kart ${SINIF[grup]}`} to={`/program/${x.id}`} style={{ ['--d' as string]: `${Math.min(sirasi, 11) * 0.04}s` }}>
      <span className="sira-kart-ust">
        <span className="sira-kart-ad">
          <b>{isim(x.ad)}</b>
          <span className="s">
            {x.universiteKisa} · {x.ilAd}
            {km !== null && km > 0 ? ` · ${t('{n} km', { n: sayi(km) })}` : ''}
          </span>
          {(x.burs || x.ogretimDili !== 'Türkçe' || x.tur === 'Vakıf') && (
            <span className="sira-kart-rozetler">
              {x.tur === 'Vakıf' && <i className="v">{t('Vakıf')}</i>}
              {x.burs && <i>{t(x.burs)}</i>}
              {x.ogretimDili !== 'Türkçe' && <i>{t(x.ogretimDili)}</i>}
            </span>
          )}
        </span>
        <span className="sira-kart-fark">
          <b className="num">{sayi(Math.abs(fark))}</b>
          <small>{fark >= 0 ? t('sıra öndesin') : t('sıra gerisindesin')}</small>
        </span>
      </span>

      <span className="pist" aria-hidden="true">
        <span className="pist-yol" />
        <span className={`pist-ara${fark >= 0 ? '' : ' geri'}`} style={{ left: `${Math.min(bayrak, ucak)}%`, width: `${Math.abs(ucak - bayrak)}%` }} />
        <span className="pist-bayrak" style={{ left: `${bayrak}%` }}>
          <svg viewBox="0 0 24 28">
            <path d="M4 27V3" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
            <path d="M5 3h15l-4 5 4 5H5z" fill="currentColor" />
          </svg>
          <small>
            {t('Taban')} {sayi(x.tabanSira)}
          </small>
        </span>
        <span className="pist-ucak" style={{ left: `${ucak}%` }}>
          <small>
            {t('Sen')} {sayi(sira)}
          </small>
          <svg viewBox="0 0 52 28">
            <path d="M2 4L50 14L2 24L10 14Z" fill="var(--blue)" />
            <path d="M10 14L50 14L6 20Z" fill="var(--blue-soft)" />
          </svg>
        </span>
      </span>

      {yillar.length > 0 && (
        <span className="sira-yillar">
          <span className="sira-yillar-lb">{t('Bu sıra yeter miydi?')}</span>
          {yillar.map((y) => {
            const yeter = y.tabanSira !== null && y.tabanSira > 0 && sira <= y.tabanSira;
            return (
              <span key={y.yil} className={`yil${yeter ? ' evet' : ' hayir'}`} title={t('{y} taban sırası: {n}', { y: y.yil, n: sayi(y.tabanSira) })}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round">
                  {yeter ? <path d="M5 12.5l4.5 4.5L19 7.5" /> : <path d="M7 7l10 10M17 7L7 17" />}
                </svg>
                {y.yil}
              </span>
            );
          })}
          <span className="gizli">{t('Son {n} yılın {k} tanesinde bu sıra yeterdi.', { n: yillar.length, k: tutan })}</span>
        </span>
      )}
    </Link>
  );
}

/**
 * Sıra girilmeden açılınca: seçili puan türünde (ve süzgeçlerde) girmesi en zor 100 program (merve, 29 Kasım).
 * Yalnız veri: son yılın taban sırasına göre sıralı, tahmin yok.
 */
function EnZorProgramlar({ programlar, pt, yukleniyor }: { programlar: ProgramOzet[]; pt: PuanTuru; yukleniyor: boolean }) {
  const liste = useMemo(
    () =>
      programlar
        .filter((x) => x.tabanSira !== null)
        .sort((a, b) => siraFarki(a.tabanSira, b.tabanSira))
        .slice(0, 100),
    [programlar],
  );
  if (yukleniyor) return <p className="bos-durum">{t('Yükleniyor…')}</p>;
  if (!liste.length) return null;
  return (
    <section className="kart sira-enzor" aria-labelledby="sira-enzor-b">
      <h2 id="sira-enzor-b">{t('{pt} puanıyla girmesi en zor {n} program', { pt: PT_ADI[pt], n: liste.length })}</h2>
      <p className="kart-alt">{t('Sıranı yazmadan önce bir fikir: son yılın taban sırasına göre. Seçtiğin bölüm, şehir ve tür süzgeçleri bu listeye de uygulanır.')}</p>
      <div className="tablo-kap">
        <table className="tablo kucuk-tablo">
          <thead>
            <tr>
              <th scope="col" className="num">
                #
              </th>
              <th scope="col">{t('Program')}</th>
              <th scope="col">{t('Üniversite')}</th>
              <th scope="col" className="enzor-il">
                {t('Şehir')}
              </th>
              <th scope="col" className="num">
                {t('Taban sıra')}
              </th>
            </tr>
          </thead>
          <tbody>
            {liste.map((x, i) => (
              <tr key={x.id}>
                <td className="num">{i + 1}</td>
                <td>
                  <Link to={`/program/${x.id}`}>{isim(x.ad)}</Link>
                </td>
                <td>
                  {x.universiteKisa}
                  <span className="enzor-il-k"> · {x.ilAd}</span>
                </td>
                <td className="enzor-il">{x.ilAd}</td>
                <td className="num">
                  <b>{sayi(x.tabanSira)}</b>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
