import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { bolumleriGetir } from '../../api/katalog';
import { BolumResmi } from '../../components/BolumResmi';
import { SayfaHatasi } from '../../components/Durum';
import { Ikon } from '../../components/Ikon';
import { SiteBasligi } from '../../components/SiteBasligi';
import { PT_ADI, PUAN_TURLERI } from '../../data/sabitler';
import type { PuanTuru } from '../../data/tipler';
import { useVeri } from '../../data/useVeri';
import { DIL, sayi, t, isim } from '../../i18n';
import { BOLUM_GRUPLARI, siraKonumu, type BolumOzet } from '../../lib/bolumler';
import { sade } from '../../lib/metin';
import { siraFarki } from '../../lib/sira';
import { kaynakYazisi } from '../../lib/kaynak';

type Siralama = 'ad' | 'okul' | 'zor' | 'bos';
const SAYFA = 60;
const YEREL_SIRA = DIL === 'en' ? 'en' : 'tr';

/**
 * /bolumler — bütün bölümler. Ara, resimli gruplardan birini seç, puan türüyle süz; bir bölüme dokun, sayfası açılsın.
 * Seçimler adreste: ?q=muh&g=muh&pt=SAY&s=okul
 */
export function BolumlerSayfasi() {
  const [p, setP] = useSearchParams();
  const q = p.get('q') ?? '';
  const g = p.get('g') ?? '';
  const pt = (PUAN_TURLERI as string[]).includes(p.get('pt') ?? '') ? (p.get('pt') as PuanTuru) : '';
  const sirala = (p.get('s') as Siralama) || 'ad';
  const [goster, setGoster] = useState(SAYFA);

  const ayarla = (degisen: Record<string, string>) => {
    const yeni = new URLSearchParams(p);
    Object.entries(degisen).forEach(([k, v]) => (v ? yeni.set(k, v) : yeni.delete(k)));
    setP(yeni, { replace: true });
    setGoster(SAYFA);
  };

  useEffect(() => {
    document.title = `${t('Bölümler')} · ÜniRota`;
    window.scrollTo(0, 0);
    return () => {
      document.title = 'ÜniRota';
    };
  }, []);

  const { veri, hata } = useVeri(bolumleriGetir, []);

  // Arama ve puan türü süzgeci (grup süzgeci ayrı: grup düğmelerindeki sayılar buna göre).
  const aranan = useMemo(() => {
    const k = sade(q).split(/\s+/).filter(Boolean);
    return (veri ?? []).filter((b) => {
      if (pt && !b.puanTurleri.includes(pt)) return false;
      if (!k.length) return true;
      const metin = sade(`${b.ad} ${isim(b.ad)}`);
      return k.every((x) => metin.includes(x));
    });
  }, [veri, q, pt]);

  const grupSayilari = useMemo(() => {
    const m = new Map<string, number>();
    // Bir bölüm birden çok grupta olabilir (Bilgisayar Mühendisliği: Bilgisayar + Mühendislik).
    aranan.forEach((b) => b.gruplar.forEach((k) => m.set(k, (m.get(k) ?? 0) + 1)));
    return m;
  }, [aranan]);

  const liste = useMemo(() => {
    const l = aranan.filter((b) => !g || b.gruplar.includes(g));
    if (sirala === 'okul') l.sort((a, b) => b.universiteSayisi - a.universiteSayisi || a.ad.localeCompare(b.ad, 'tr'));
    else if (sirala === 'zor') l.sort((a, b) => siraFarki(a.enZor || null, b.enZor || null));
    else if (sirala === 'bos') l.sort((a, b) => b.bosYer - a.bosYer || a.ad.localeCompare(b.ad, 'tr'));
    else l.sort((a, b) => isim(a.ad).localeCompare(isim(b.ad), YEREL_SIRA));
    return l;
  }, [aranan, g, sirala]);

  // Ada göre sıralıyken baş harfe göre bölümlere ayır (A, B, C ...).
  const parcalar = useMemo(() => {
    const gorunen = liste.slice(0, goster);
    // Harf başlıkları yalnız uzun listede (az bölüm varken boşluk yaratıyor).
    if (sirala !== 'ad' || liste.length <= 24) return [{ harf: '', l: gorunen }];
    const m: { harf: string; l: BolumOzet[] }[] = [];
    for (const b of gorunen) {
      const harf = isim(b.ad).charAt(0).toLocaleUpperCase(DIL === 'en' ? 'en-US' : 'tr-TR');
      const son = m[m.length - 1];
      if (son && son.harf === harf) son.l.push(b);
      else m.push({ harf, l: [b] });
    }
    return m;
  }, [liste, goster, sirala]);

  if (hata) return <SayfaHatasi />;

  return (
    <>
      <SiteBasligi />
      <main className="sayfa bolumler">
        <header className="bl-bas">
          <div>
            <h1>{t('Bölümler')}</h1>
            <p>{t('Bir bölüme dokun: nerede okunur, girmek için hangi sıra gerekir, mezunları iş buluyor mu?')}</p>
          </div>
          <div className="bl-bas-sanat" aria-hidden="true">
            {['bil', 'tip', 'huk', 'mim'].map((k) => (
              <BolumResmi key={k} grup={k} />
            ))}
          </div>
        </header>

        <section className="filtreler bl-suzgec" aria-label={t('Süzgeçler')}>
          <div className="f bl-ara">
            <label htmlFor="bl-q">{t('Bölüm ara')}</label>
            <span className="bl-ara-kutu">
              <Ikon ad="ara" />
              <input
                id="bl-q"
                className="inp"
                type="search"
                placeholder={t('Örnek: Psikoloji, Mühendislik')}
                value={q}
                onChange={(e) => ayarla({ q: e.target.value })}
              />
            </span>
          </div>
          <div className="f">
            <span className="lb" id="bl-pt">
              {t('Puan türü')}
            </span>
            <div className="seg-kucuk" role="group" aria-labelledby="bl-pt">
              <button type="button" aria-pressed={!pt} onClick={() => ayarla({ pt: '' })}>
                {t('Hepsi')}
              </button>
              {PUAN_TURLERI.map((x) => (
                <button key={x} type="button" aria-pressed={pt === x} onClick={() => ayarla({ pt: x })} title={PT_ADI[x]}>
                  {x}
                </button>
              ))}
            </div>
          </div>
          <div className="f">
            <label htmlFor="bl-s">{t('Sırala')}</label>
            <div className="selw">
              <select id="bl-s" className="inp" value={sirala} onChange={(e) => ayarla({ s: e.target.value === 'ad' ? '' : e.target.value })}>
                <option value="ad">{t('Ada göre (A–Z)')}</option>
                <option value="okul">{t('En çok okulda olan')}</option>
                <option value="zor">{t('Girmesi en zor')}</option>
                <option value="bos">{t('En çok boş yer kalan')}</option>
              </select>
            </div>
          </div>
        </section>

        <section className="bl-gruplar" aria-label={t('Bölüm grupları')}>
          <button type="button" className="bl-grup" aria-pressed={!g} onClick={() => ayarla({ g: '' })}>
            <span className="bl-daire hepsi" aria-hidden="true">
              <svg viewBox="0 0 48 48">
                <rect x="8" y="8" width="13" height="13" rx="3" />
                <rect x="27" y="8" width="13" height="13" rx="3" />
                <rect x="8" y="27" width="13" height="13" rx="3" />
                <rect x="27" y="27" width="13" height="13" rx="3" />
              </svg>
            </span>
            <span className="bl-grup-ad">{t('Hepsi')}</span>
            <small className="num">{sayi(aranan.length)}</small>
          </button>
          {BOLUM_GRUPLARI.filter((x) => grupSayilari.get(x.k) || g === x.k).map((x) => (
            <button key={x.k} type="button" className="bl-grup" aria-pressed={g === x.k} onClick={() => ayarla({ g: g === x.k ? '' : x.k })}>
              <BolumResmi grup={x.k} />
              <span className="bl-grup-ad">{t(x.ad)}</span>
              <small className="num">{sayi(grupSayilari.get(x.k) ?? 0)}</small>
            </button>
          ))}
        </section>

        <div className="bl-sayi-satir">
          <h2 className="uni-sayi" aria-live="polite">
            {veri ? t('{n} bölüm', { n: sayi(liste.length) }) : t('Yükleniyor…')}
          </h2>
          <p className="bl-olcek" aria-hidden="true">
            <span className="bl-olcek-cubuk" />
            {t('Çubuk: girmek için gereken başarı sırası. Sola yakın = girmesi zor.')}
          </p>
        </div>

        {!veri ? (
          <div className="bl-izgara">
            {Array.from({ length: 9 }, (_, i) => (
              <div key={i} className="iskelet" style={{ height: 120 }} />
            ))}
          </div>
        ) : liste.length === 0 ? (
          <div className="kart liste-bos">
            <p>{t('Bu aramayla bölüm bulamadık.')}</p>
            <button type="button" className="btn alt" onClick={() => ayarla({ q: '', g: '', pt: '' })}>
              {t('Süzgeçleri temizle')}
            </button>
          </div>
        ) : (
          parcalar.map((parca) => (
            <section key={parca.harf || 'hepsi'} className="bl-parca" aria-label={parca.harf || undefined}>
              {parca.harf && (
                <h3 className="bl-harf" aria-hidden="true">
                  {parca.harf}
                </h3>
              )}
              <ul className="bl-izgara">
                {parca.l.map((b) => (
                  <BolumKarti key={b.slug} b={b} bosGoster={sirala === 'bos'} />
                ))}
              </ul>
            </section>
          ))
        )}

        {liste.length > goster && (
          <div className="daha">
            <button type="button" className="btn alt" onClick={() => setGoster((x) => x + SAYFA)}>
              {t('Daha fazla göster')}
            </button>
            <span>{t('{n} bölümün {g} tanesi', { n: sayi(liste.length), g: sayi(goster) })}</span>
          </div>
        )}
        <p className="kaynak">{kaynakYazisi('YÖK Atlas')}</p>
      </main>
    </>
  );
}

function BolumKarti({ b, bosGoster }: { b: BolumOzet; bosGoster?: boolean }) {
  const sol = siraKonumu(b.enZor);
  const sag = siraKonumu(b.enKolay);
  return (
    <li>
      <Link className="bl-kart" to={`/bolum/${b.slug}`}>
        <BolumResmi grup={b.grup} />
        <span className="bl-kart-metin">
          <b>{isim(b.ad)}</b>
          <small>
            {t('{u} üniversite · {i} şehir', { u: sayi(b.universiteSayisi), i: sayi(b.ilSayisi) })} · {b.puanTurleri.join(', ')}
          </small>
          <span className="bl-aralik" aria-hidden="true">
            <span style={{ left: `${sol}%`, width: `${Math.max(2, sag - sol)}%` }} />
          </span>
          <small className="num">
            {b.enZor === b.enKolay
              ? t('Taban sıra: {a}', { a: sayi(b.enZor) })
              : t('Taban sıra: {a} – {b}', { a: sayi(b.enZor), b: sayi(b.enKolay) })}
          </small>
          {bosGoster && (
            <small className="bl-bos num">
              {b.bosYer
                ? t('{n} yer boş kaldı · doluluk {y}', { n: sayi(b.bosYer), y: `%${Math.round((1 - b.bosYer / Math.max(1, b.kontenjan)) * 100)}` })
                : t('Bütün yerler doldu')}
            </small>
          )}
        </span>
      </Link>
    </li>
  );
}
