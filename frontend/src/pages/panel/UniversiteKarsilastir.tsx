import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { universiteDetayiGetir } from '../../api/katalog';
import { ORNEK_MOD } from '../../api/ayarlar';
import { IndirmeDugmeleri, type IndirilecekVeri } from '../../components/IndirmeDugmeleri';
import { SayfaHatasi } from '../../components/Durum';
import { eksenStili, Grafik, temelAyarlar, useRenkler, type Renkler } from '../../components/Grafik';
import { SecimKutusu } from '../../components/SecimKutusu';
import { Secilenler } from '../../components/Secilenler';
import type { Burs, ProgramOzet, UniTuru, YilVerisi } from '../../data/tipler';
import { useVeri } from '../../data/useVeri';
import { puanYaz, sayi, t, isim } from '../../i18n';
import { bolumSlug } from '../../lib/bolumler';
import { kaynakYazisi } from '../../lib/kaynak';
import { sade } from '../../lib/metin';
import { doluSayilar, siraFarki } from '../../lib/sira';
import { ortanca, PanoBasligi, PanoIskeleti, usePanoVerisi, useSuzgecler, yuzde } from './ortak';

const EN_COK = 5;

/** Her seçilen okulun rengi (sırayla): çip, tablo başlığı, hücre çubuğu ve grafik çizgisi aynı renkte. */
const RENK_CSS = ['var(--blue)', 'var(--coral)', 'var(--green)', 'var(--yellow-2)', 'var(--m-r4)'];
const renkGrafik = (r: Renkler, i: number) => [r.blue, r.coral, r.green, r.yellow, r.r4][i % 5];

/** Vakıf okullarında hangi burs türünün programları karşılaştırılsın (adres çubuğunda ?burs=). Devlet programları hep dahil. */
const BURS_TURLERI: { kod: string; burs: Exclude<Burs, null> }[] = [
  { kod: 'tam', burs: 'Tam burslu' },
  { kod: '50', burs: '%50 indirimli' },
  { kod: '25', burs: '%25 indirimli' },
  { kod: 'ucretli', burs: 'Ücretli' },
];

/** Öğrencinin bir yılda ödeyeceği ücret: YÖK Atlas liste fiyatı verir, indirimi biz uyguluyoruz. */
function odenen(p: ProgramOzet): number | null {
  if ((p.tur === 'Devlet' && p.burs === null) || p.burs === 'Tam burslu') return 0;
  if (p.ucret === null || p.ucret === undefined) return null;
  if (p.burs === '%50 indirimli') return Math.round(p.ucret * 0.5);
  if (p.burs === '%25 indirimli') return Math.round(p.ucret * 0.75);
  return p.ucret;
}

interface Uni {
  id: number;
  ad: string;
  kisa: string;
  ilAd: string;
  tur: UniTuru;
  programlar: ProgramOzet[];
}

/** Tablo hücresi: yazı ve isteğe bağlı çubuk (satırdaki en büyüğe göre) ya da "en iyi" işareti. */
interface Hucre {
  yazi: string;
  deger?: number | null;
  /** hücre bir sayfaya bağlanıyorsa (ör. programın kendisi) */
  bag?: string;
}
interface Satir {
  ad: string;
  hucreler: Hucre[];
  /** 'cubuk': değerin satırdaki en büyüğe oranı çubukla; 'en-kucuk' / 'en-buyuk': en iyi hücre vurgulanır */
  tur?: 'cubuk' | 'en-kucuk' | 'en-buyuk';
  ipucu?: string;
}

/**
 * /karsilastir (herkese açık) — en çok beş üniversite ve bir bölüm yan yana (şartname §12.4: seçilen okullarda
 * aynı bölümün kontenjanı, taban sırası, doluluğu, ücreti, bursu, yıllara göre değişimi ve araştırma göstergeleri).
 * Önce okulların genel sayıları, sonra seçilen bölümün her okuldaki hâli, en altta dört yılın taban sırası ya da puanı.
 * Sayfa boş açılır: önce bölüm, sonra süzgeçler, sonra okullar (OkulSecimi). Seçimler adres çubuğunda:
 * ?b=Bilgisayar Mühendisliği&u=12,34,56&il=34&tur=Devlet&dil=İngilizce&sira=50&burs=tam. Ana sayfadaki iki okullu kart ?u= ile gelir.
 */
export function UniversiteKarsilastir() {
  const { veri, hata } = usePanoVerisi();
  const s = useSuzgecler();
  const uDegeri = s.params.get('u') ?? '';
  const idler = useMemo(
    () =>
      [
        ...new Set(
          uDegeri
            .split(',')
            .map(Number)
            .filter((x) => Number.isInteger(x) && x > 0),
        ),
      ].slice(0, EN_COK),
    [uDegeri],
  );

  const unis = useMemo(() => {
    const m = new Map<number, Uni>();
    for (const p of veri?.programlar ?? []) {
      const u = m.get(p.universiteId);
      if (u) u.programlar.push(p);
      else
        m.set(p.universiteId, {
          id: p.universiteId,
          ad: p.universiteAd,
          kisa: p.universiteKisa,
          ilAd: p.ilAd,
          tur: p.tur,
          programlar: [p],
        });
    }
    return m;
  }, [veri]);
  const secili = useMemo(() => idler.map((id) => unis.get(id)).filter((x): x is Uni => !!x), [idler, unis]);

  // Bütün bölümler ve kaç okulda okutuldukları (1. adım). Sayfa boş açılır; önce bölüm seçilir.
  const tumBolumler = useMemo(() => {
    const m = new Map<string, Set<number>>();
    (veri?.programlar ?? []).forEach((p) => m.set(p.bolum, (m.get(p.bolum) ?? new Set()).add(p.universiteId)));
    return [...m].sort((a, b) => a[0].localeCompare(b[0], 'tr')).map(([ad, l]) => ({ ad, okul: l.size }));
  }, [veri]);
  // Seçilen okulların ortak bölümleri (ana sayfadan yalnız okullarla gelinirse bölümü buradan tahmin ederiz).
  const ortakBolum = useMemo(() => {
    const m = new Map<string, Set<number>>();
    secili.forEach((u) => u.programlar.forEach((p) => m.set(p.bolum, (m.get(p.bolum) ?? new Set()).add(u.id))));
    return [...m].sort((a, b) => b[1].size - a[1].size || a[0].localeCompare(b[0], 'tr'))[0]?.[0] ?? '';
  }, [secili]);
  const istenen = s.params.get('b') ?? '';
  const bolum = tumBolumler.some((b) => b.ad === istenen) ? istenen : secili.length ? ortakBolum : '';

  const yaz = (l: number[]) => s.ayarla({ u: l.join(',') });
  const ekle = (id: number) => idler.length < EN_COK && !idler.includes(id) && yaz([...idler, id]);
  const cikar = (id: number) => yaz(idler.filter((x) => x !== id));
  const bolumSec = (b: string) => s.ayarla({ b, u: idler.filter((id) => unis.get(id)?.programlar.some((p) => p.bolum === b)).join(',') });

  if (hata) return <SayfaHatasi />;

  return (
    <>
      <PanoBasligi baslik={t('Üniversite karşılaştır')} aciklama={t('Beş üniversiteye kadar seç, bir bölümde yan yana gör.')} />

      {!veri ? (
        <PanoIskeleti />
      ) : (
        <>
          <OkulSecimi
            veri={veri.programlar}
            unis={unis}
            secili={secili}
            bolum={bolum}
            tumBolumler={tumBolumler}
            params={s.params}
            ayarla={s.ayarla}
            bolumSec={bolumSec}
            ekle={ekle}
            cikar={cikar}
          />

          {secili.length > 0 && (
            <>
              {bolum && (
                <BolumKarsilastirma
                  bolum={bolum}
                  unis={secili}
                  yillar={veri.yillar}
                  bursKodu={s.params.get('burs') ?? ''}
                  onBurs={(kod) => s.ayarla({ burs: kod })}
                  dilDegeri={s.params.get('tdil') ?? s.params.get('dil') ?? ''}
                  onDil={(d) => s.ayarla({ tdil: d })}
                />
              )}
              <GenelTablo unis={secili} yillar={veri.yillar} />
            </>
          )}
          <p className="kaynak">{kaynakYazisi('YÖK Atlas')}</p>
        </>
      )}
    </>
  );
}

/** Boş açılan sayfada tek tıkla başlatan örnekler. */
const ORNEKLER: { ad: string; ayar: Record<string, string> }[] = [
  { ad: 'İstanbul’da Bilgisayar Mühendisliği', ayar: { b: 'Bilgisayar Mühendisliği', il: '34' } },
  { ad: 'Ankara’daki devlet okullarında Tıp', ayar: { b: 'Tıp', il: '6', tur: 'Devlet' } },
  { ad: 'İlk 10 binde Hukuk', ayar: { b: 'Hukuk', sira: '10' } },
];

const SIRA_ARALIKLARI: [string, string][] = [
  ['', 'Hepsi'],
  ['10', 'İlk 10 bin'],
  ['50', 'İlk 50 bin'],
  ['100', 'İlk 100 bin'],
  ['100+', '100 binden sonra'],
];

/** "Hepsi" ve birkaç seçenekten oluşan düğme grubu; seçili olana yeniden basmak bir şey değiştirmez. */
function Dugmeler({ etiket, secenekler, deger, onSec }: { etiket: string; secenekler: [string, string][]; deger: string; onSec: (v: string) => void }) {
  return (
    <div className="seg-kucuk" role="group" aria-label={etiket}>
      {secenekler.map(([v, ad]) => (
        <button key={v || 'hepsi'} type="button" aria-pressed={deger === v} onClick={() => onSec(v)}>
          {t(ad)}
        </button>
      ))}
    </div>
  );
}

/**
 * Seçim kartı, üç adım: 1) bölüm, 2) süzgeçler (şehir, tür, dil, sıra; hepsinde "Hepsi" seçili başlar),
 * 3) bu bölümü okutan ve süzgeçlere uyan okullar, en zordan kolaya; "Ekle" ile beşe kadar seçilir.
 * Okulunu bilen için ad yazarak ekleme kutusu da var. Süzgeçler adres çubuğunda: ?il=34,6&tur=Devlet&dil=İngilizce&sira=50
 */
function OkulSecimi({
  veri,
  unis,
  secili,
  bolum,
  tumBolumler,
  params,
  ayarla,
  bolumSec,
  ekle,
  cikar,
}: {
  veri: ProgramOzet[];
  unis: Map<number, Uni>;
  secili: Uni[];
  bolum: string;
  tumBolumler: { ad: string; okul: number }[];
  params: URLSearchParams;
  ayarla: (d: Record<string, string>) => void;
  bolumSec: (b: string) => void;
  ekle: (id: number) => void;
  cikar: (id: number) => void;
}) {
  const [hepsiAcik, setHepsiAcik] = useState(false);
  const ilDegeri = params.get('il') ?? '';
  const iller = useMemo(() => [...new Set(ilDegeri.split(',').map(Number).filter((x) => Number.isInteger(x) && x > 0))], [ilDegeri]);
  const tur = params.get('tur') ?? '';
  const dil = params.get('dil') ?? '';
  const sira = params.get('sira') ?? '';

  const bolumProg = useMemo(() => (bolum ? veri.filter((p) => p.bolum === bolum) : []), [veri, bolum]);
  const ilSecenekleri = useMemo(() => {
    const m = new Map<number, { ad: string; okul: Set<number> }>();
    bolumProg.forEach((p) => {
      const x = m.get(p.il) ?? { ad: p.ilAd, okul: new Set<number>() };
      x.okul.add(p.universiteId);
      m.set(p.il, x);
    });
    return [...m]
      .sort((a, b) => a[1].ad.localeCompare(b[1].ad, 'tr'))
      .map(([il, x]) => ({ deger: String(il), ad: x.ad, ek: t('{n} okul', { n: x.okul.size }) }));
  }, [bolumProg]);
  const ilAdi = useMemo(() => new Map(ilSecenekleri.map((x) => [Number(x.deger), x.ad])), [ilSecenekleri]);
  const diller = useMemo(() => {
    const m = new Map<string, number>();
    bolumProg.forEach((p) => m.set(p.ogretimDili, (m.get(p.ogretimDili) ?? 0) + 1));
    return [...m].sort((a, b) => b[1] - a[1]).map(([d]) => d);
  }, [bolumProg]);

  // Süzgeçlere uyan okullar. Devlet okulunda yalnız normal programlar (ücretli UOLP'ler tabloda da sayılmıyor);
  // vakıfta bütün burs türleri, en iyi sıranın hangi türden geldiği yanında yazar.
  const adaylar = useMemo(() => {
    const m = new Map<number, ProgramOzet[]>();
    bolumProg.forEach((p) => {
      if (dil && p.ogretimDili !== dil) return;
      if (p.tur === 'Devlet' && p.burs !== null) return;
      m.set(p.universiteId, [...(m.get(p.universiteId) ?? []), p]);
    });
    const sinir = sira === '10' ? 10000 : sira === '50' ? 50000 : sira === '100' ? 100000 : 0;
    return [...m]
      .map(([id, ps]) => {
        const sirali = [...ps].sort((a, b) => siraFarki(a.tabanSira, b.tabanSira));
        return { u: unis.get(id)!, ps, enIyi: sirali[0]?.tabanSira ?? null, enIyiP: sirali[0] };
      })
      .filter((a) => a.u)
      .filter((a) => !tur || a.u.tur === tur)
      .filter((a) => !iller.length || a.ps.some((p) => iller.includes(p.il)))
      .filter((a) => (sira === '100+' ? !a.enIyi || a.enIyi > 100000 : !sinir || (a.enIyi !== null && a.enIyi <= sinir)))
      .sort((a, b) => siraFarki(a.enIyi, b.enIyi) || a.u.ad.localeCompare(b.u.ad, 'tr'));
  }, [bolumProg, unis, dil, tur, iller, sira]);
  // Listede okul adı, kısa adı ya da şehirle arama; ararken bütün eşleşenler görünür.
  const [ara, setAra] = useState('');
  const bulunan = useMemo(() => {
    const k = sade(ara).split(/\s+/).filter(Boolean);
    return k.length ? adaylar.filter((a) => k.every((x) => sade(`${a.u.ad} ${a.u.kisa} ${a.u.ilAd}`).includes(x))) : adaylar;
  }, [adaylar, ara]);
  const gosterilen = hepsiAcik || ara ? bulunan : bulunan.slice(0, 8);
  const suzgecVar = !!(iller.length || tur || dil || sira);

  return (
    <section className="kart uk-secim" aria-labelledby="uk-sec">
      <h2 id="uk-sec" className="gizli">
        {t('Üniversiteleri seç')}
      </h2>
      {secili.length > 0 && (
        <ul className="secilenler uk-cipler" aria-label={t('Seçilen üniversiteler')}>
          {secili.map((u, i) => (
            <li key={u.id} style={{ ['--c' as string]: RENK_CSS[i] }}>
              <span className="uk-nokta" aria-hidden="true" />
              <span>
                <b>{u.kisa}</b> <small>{u.ilAd}</small>
              </span>
              <button type="button" onClick={() => cikar(u.id)} aria-label={t('{ad} listeden çıkar', { ad: u.ad })}>
                ×
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="uk-adim">
        <label className="uk-adim-bas" htmlFor="uk-b">
          <span className="uk-no">1</span> {t('Hangi bölümü karşılaştıralım?')}
        </label>
        <SecimKutusu
          id="uk-b"
          secenekler={tumBolumler.map((b) => ({ deger: b.ad, ad: isim(b.ad), ek: t('{n} okulda', { n: b.okul }) }))}
          deger={bolum}
          onSec={(v) => v && bolumSec(v)}
          yerTutucu={t('Bölüm adını yaz ya da listeden seç')}
          temizlenir={false}
        />
      </div>

      {!bolum && (
        <div className="uk-bos">
          <p>{t('Önce bir bölüm seç. Sonra o bölümü okutan okulları şehre, türe ve dile göre süzüp en çok beşini yan yana koyabilirsin.')}</p>
          <p className="uk-ornek-bas">{t('Ya da bir örnekle başla:')}</p>
          <div className="uk-ornekler">
            {ORNEKLER.map((o) => (
              <button key={o.ad} type="button" onClick={() => ayarla(o.ayar)}>
                {t(o.ad)} <span aria-hidden="true">→</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {bolum && (
        <>
          <div className="uk-adim">
            <p className="uk-adim-bas">
              <span className="uk-no">2</span> {t('İstersen daralt')}
              {suzgecVar && (
                <button type="button" className="uk-sifirla" onClick={() => ayarla({ il: '', tur: '', dil: '', sira: '' })}>
                  {t('Hepsini sıfırla')}
                </button>
              )}
            </p>
            <div className="uk-suzgecler">
              <div className="f">
                <label htmlFor="uk-il">{t('Şehir')}</label>
                <SecimKutusu
                  id="uk-il"
                  secenekler={ilSecenekleri}
                  deger=""
                  bosAd={t('Hepsi')}
                  onSec={(v) => ayarla({ il: v ? [...iller, Number(v)].join(',') : '' })}
                  yerTutucu={iller.length ? t('Bir şehir daha ekle') : t('Hepsi')}
                  gizle={new Set(iller.map(String))}
                  temizlenir={false}
                />
                <Secilenler
                  etiket={t('Seçilen şehirler')}
                  ogeler={iller.map((x) => ({ k: String(x), ad: ilAdi.get(x) ?? String(x) }))}
                  cikar={(k) => ayarla({ il: iller.filter((x) => x !== Number(k)).join(',') })}
                  temizle={() => ayarla({ il: '' })}
                />
              </div>
              <div className="f">
                <span className="uk-etiket">{t('Üniversite türü')}</span>
                <Dugmeler
                  etiket={t('Üniversite türü')}
                  secenekler={[
                    ['', 'Hepsi'],
                    ['Devlet', 'Devlet'],
                    ['Vakıf', 'Vakıf'],
                  ]}
                  deger={tur}
                  onSec={(v) => ayarla({ tur: v })}
                />
              </div>
              <div className="f">
                <span className="uk-etiket">{t('Öğretim dili')}</span>
                <Dugmeler etiket={t('Öğretim dili')} secenekler={[['', 'Hepsi'], ...diller.map((d): [string, string] => [d, d])]} deger={dil} onSec={(v) => ayarla({ dil: v })} />
              </div>
              <div className="f">
                <span className="uk-etiket">{t('Taban sıra (okulun en iyi programı)')}</span>
                <Dugmeler etiket={t('Taban sıra')} secenekler={SIRA_ARALIKLARI} deger={sira} onSec={(v) => ayarla({ sira: v })} />
              </div>
            </div>
          </div>

          <div className="uk-adim">
            <p className="uk-adim-bas">
              <span className="uk-no">3</span> {t('Okulları seç')}
              <small>{t('{n} okul uygun, en çok beşini seçebilirsin', { n: adaylar.length })}</small>
            </p>
            {adaylar.length > 0 && (
              <div className="uk-ara">
                <label htmlFor="uk-ara" className="gizli">
                  {t('Listede okul ara')}
                </label>
                <input
                  id="uk-ara"
                  className="inp"
                  type="search"
                  autoComplete="off"
                  placeholder={t('Okul adı ya da şehir yaz, liste süzülsün')}
                  value={ara}
                  onChange={(e) => setAra(e.target.value)}
                />
              </div>
            )}
            {adaylar.length === 0 ? (
              <p className="kart-alt">{t('Bu süzgeçlere uyan okul yok. Bir süzgeci “Hepsi” yapmayı dene.')}</p>
            ) : bulunan.length === 0 ? (
              <p className="kart-alt">{t('“{q}” ile eşleşen okul yok. Okul bu bölümü okutmuyor ya da süzgeçlerin dışında kalıyor olabilir.', { q: ara })}</p>
            ) : (
              <ul className="uk-adaylar">
                {gosterilen.map((a) => {
                  const i = secili.findIndex((u) => u.id === a.u.id);
                  const sec = i >= 0;
                  return (
                    <li key={a.u.id} className={sec ? 'secili' : undefined} style={sec ? { ['--c' as string]: RENK_CSS[i] } : undefined}>
                      <span className="uk-aday-ad">
                        <b>{a.u.ad}</b>
                        <small>
                          {t(a.u.tur)} · {a.u.ilAd} · {t('{n} program', { n: a.ps.length })}
                        </small>
                      </span>
                      <span className="uk-aday-sira">
                        <b className="num">{a.enIyi ? sayi(a.enIyi) : t('Dolmadı')}</b>
                        <small>{a.enIyiP?.burs ? t('en iyi taban sıra · {b}', { b: t(a.enIyiP.burs) }) : t('en iyi taban sıra')}</small>
                      </span>
                      <button
                        type="button"
                        className={sec ? 'uk-ekle cikar' : 'uk-ekle'}
                        disabled={!sec && secili.length >= EN_COK}
                        onClick={() => (sec ? cikar(a.u.id) : ekle(a.u.id))}
                        aria-label={sec ? t('{ad} listeden çıkar', { ad: a.u.ad }) : t('{ad} ekle', { ad: a.u.ad })}
                      >
                        {sec ? t('Çıkar') : t('Ekle')}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            {!ara && adaylar.length > 8 && (
              <button type="button" className="uk-daha" onClick={() => setHepsiAcik(!hepsiAcik)}>
                {hepsiAcik ? t('Daha az göster') : t('Hepsini göster ({n})', { n: adaylar.length })}
              </button>
            )}
            {secili.length >= EN_COK && <p className="kart-alt">{t('Beş üniversite seçtin. Yenisini eklemek için birini çıkar.')}</p>}
          </div>
        </>
      )}
    </section>
  );
}

/** Son yılın kontenjanı ve yerleşeni (program listesinden; yıllık veri varsa ondan). */
function sonYil(p: ProgramOzet, yillar: Map<number, YilVerisi[]>) {
  const y = yillar.get(p.id);
  const son = y?.[y.length - 1];
  const k = son?.kontenjan ?? p.kontenjan;
  return { k, y: Math.min(son?.yerlesen ?? p.yerlesen, k) };
}

/** Renkli karşılaştırma tablosu: her okulun sütunu kendi renginde; sayı satırlarında çubuk, sıra satırlarında en iyisi işaretli. */
function Tablo({ unis, satirlar, baslikAlt }: { unis: Uni[]; satirlar: Satir[]; baslikAlt: (u: Uni) => string }) {
  const indirilecek = (): IndirilecekVeri => ({
    basliklar: ['', ...unis.map((u) => u.kisa)],
    satirlar: satirlar.map((s) => [s.ad, ...s.hucreler.map((h) => (typeof h.deger === 'number' && Number.isFinite(h.deger) ? h.deger : h.yazi))]),
  });
  return (
    <>
    <div className="tablo-kap">
      <table className="tablo kucuk-tablo karsi-tablo uk-tablo">
        <thead>
          <tr>
            <td />
            {unis.map((u, i) => (
              <th key={u.id} scope="col" style={{ ['--c' as string]: RENK_CSS[i] }}>
                <Link to={`/universite/${u.id}`}>{u.kisa}</Link>
                <small className="tur">{baslikAlt(u)}</small>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {satirlar.map((s) => {
            const sayilar = s.hucreler.map((h) => h.deger).filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
            const enBuyuk = sayilar.length ? Math.max(...sayilar) : 0;
            const enIyi = s.tur === 'en-kucuk' ? Math.min(...sayilar) : s.tur === 'en-buyuk' ? enBuyuk : null;
            return (
              <tr key={s.ad}>
                <th scope="row" title={s.ipucu}>
                  {s.ad}
                </th>
                {s.hucreler.map((h, i) => {
                  const iyi = enIyi !== null && sayilar.length > 1 && h.deger === enIyi;
                  return (
                    <td key={i} className={`num${iyi ? ' uk-iyi' : ''}`} style={{ ['--c' as string]: RENK_CSS[i] }}>
                      <span className="uk-deger">{h.bag ? <Link to={h.bag}>{h.yazi}</Link> : h.yazi}</span>
                      {iyi && <span className="uk-rozet">{s.tur === 'en-kucuk' ? t('en zor') : t('en yüksek')}</span>}
                      {s.tur === 'cubuk' && typeof h.deger === 'number' && enBuyuk > 0 && (
                        <span className="uk-cubuk" aria-hidden="true">
                          <i
                            style={{
                              width: `${Math.max(3, (h.deger / enBuyuk) * 100)}%`,
                            }}
                          />
                        </span>
                      )}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
    <IndirmeDugmeleri ad="unirota-universite-karsilastirma" hazirla={indirilecek} />
    </>
  );
}

/** Okulların genel sayıları: program, kontenjan, doluluk, ortanca sıra, araştırma (OpenAlex). */
function GenelTablo({ unis, yillar }: { unis: Uni[]; yillar: Map<number, YilVerisi[]> }) {
  // Yayın sayısı OpenAlex'ten gelecek; örnek modda örnek değer var, gerçek modda veri gelene kadar boş.
  const detay = useVeri(() => Promise.all(unis.map((u) => universiteDetayiGetir(u.id))), [unis.map((u) => u.id).join(',')]);
  const satir = unis.map((u) => {
    let k = 0;
    let y = 0;
    let bos = 0;
    u.programlar.forEach((p) => {
      const s = sonYil(p, yillar);
      k += s.k;
      y += s.y;
      if (s.y < s.k) bos++;
    });
    const tb = doluSayilar(u.programlar.map((p) => p.tabanSira));
    const yayin = detay.veri?.find((d) => d?.id === u.id)?.yayin ?? 0;
    return {
      u,
      k,
      y,
      bos,
      orta: tb.length ? ortanca(tb) : null,
      bolum: new Set(u.programlar.map((p) => p.bolum)).size,
      yayin,
    };
  });
  return (
    <section className="kart" aria-labelledby="uk-genel">
      <h2 id="uk-genel">{t('Okullar genel olarak')}</h2>
      <p className="kart-alt">{t('Bu yılın bütün lisans programları.')}</p>
      <Tablo
        unis={unis}
        baslikAlt={(u) => `${t(u.tur)} · ${u.ilAd}`}
        satirlar={[
          {
            ad: t('Program'),
            tur: 'cubuk',
            hucreler: satir.map((x) => ({
              yazi: sayi(x.u.programlar.length),
              deger: x.u.programlar.length,
            })),
          },
          {
            ad: t('Bölüm'),
            tur: 'cubuk',
            hucreler: satir.map((x) => ({
              yazi: sayi(x.bolum),
              deger: x.bolum,
            })),
          },
          {
            ad: t('Kontenjan'),
            tur: 'cubuk',
            hucreler: satir.map((x) => ({ yazi: sayi(x.k), deger: x.k })),
          },
          {
            ad: t('Doluluk'),
            tur: 'cubuk',
            hucreler: satir.map((x) => ({
              yazi: yuzde(x.y / Math.max(1, x.k)),
              deger: x.y / Math.max(1, x.k),
            })),
          },
          {
            ad: t('Boş yer kalan program'),
            tur: 'cubuk',
            hucreler: satir.map((x) => ({ yazi: sayi(x.bos), deger: x.bos })),
          },
          {
            ad: t('Ortanca taban sıra'),
            tur: 'en-kucuk',
            hucreler: satir.map((x) => ({ yazi: sayi(x.orta), deger: x.orta })),
          },
          {
            ad: t('Bilimsel yayın (bir yılda)'),
            tur: 'cubuk',
            hucreler: satir.map((x) => ({
              yazi: x.yayin ? sayi(x.yayin) : '–',
              deger: x.yayin || null,
            })),
          },
        ]}
      />
      {!ORNEK_MOD && <p className="kart-alt">{t('Bilimsel yayın sayısı OpenAlex verisi veritabanına eklenince görünecek.')}</p>}
    </section>
  );
}

/** UOLP: uluslararası ortak lisans; devlet okulunda da ücretli, burs türü (Ücretli, %50 ...) taşır. */
const uolpMu = (p: ProgramOzet) => /UOLP/i.test(p.ad) || (p.tur === 'Devlet' && p.burs !== null);
/** Açıköğretim ve uzaktan öğretim programları örgünle karışmasın. */
const acikMu = (p: ProgramOzet) => /açıköğretim|açık öğretim|uzaktan/i.test(p.ad);

/**
 * Seçilen bölümün her okuldaki hâli: tablo ve dört yılın grafiği.
 * Her sütunda TEK program var, hiçbir sayı toplanmaz (merve, 28 Kasım: dil ve burs türüne göre sıralar çok farklı).
 * Okulun havuzu: örgün, UOLP olmayan programlar; yoksa UOLP; o da yoksa açıköğretim. Havuzdan seçilen burs türü
 * (burs türü olan havuzlarda) ve seçilen öğretim dili süzülür; birden çok kalırsa en zor girilen gösterilir.
 */
function BolumKarsilastirma({
  bolum,
  unis,
  yillar,
  bursKodu,
  onBurs,
  dilDegeri,
  onDil,
}: {
  bolum: string;
  unis: Uni[];
  yillar: Map<number, YilVerisi[]>;
  bursKodu: string;
  onBurs: (kod: string) => void;
  dilDegeri: string;
  onDil: (d: string) => void;
}) {
  const havuzlar = unis.map((u) => {
    const hepsi = u.programlar.filter((p) => p.bolum === bolum);
    const normal = hepsi.filter((p) => !uolpMu(p) && !acikMu(p));
    const uolp = hepsi.filter((p) => uolpMu(p) && !acikMu(p));
    const acik = hepsi.filter(acikMu);
    const tur: 'normal' | 'uolp' | 'acik' | 'yok' = normal.length ? 'normal' : uolp.length ? 'uolp' : acik.length ? 'acik' : 'yok';
    const havuz = tur === 'normal' ? normal : tur === 'uolp' ? uolp : acik;
    return { u, hepsi, havuz, tur, disaridaUolp: tur === 'normal' ? uolp.length : 0 };
  });

  // Burs türü seçimi: havuzunda burs türü olan okullardaki türler (vakıflar ve yalnız UOLP'si olan devlet okulları).
  const turler = BURS_TURLERI.filter((b) => havuzlar.some((h) => h.havuz.some((p) => p.burs === b.burs)));
  const secilen = turler.find((b) => b.kod === bursKodu) ?? turler[0] ?? null;
  const bursSuz = (h: (typeof havuzlar)[number]) => (h.havuz.some((p) => p.burs !== null) ? h.havuz.filter((p) => p.burs === secilen?.burs) : h.havuz);

  // Öğretim dili: seçili okullarda olan diller; başta en çok okulda olan (eşitse Türkçe önce).
  const diller = useMemo(() => {
    const m = new Map<string, number>();
    havuzlar.forEach((h) => new Set(bursSuz(h).map((p) => p.ogretimDili)).forEach((d) => m.set(d, (m.get(d) ?? 0) + 1)));
    return [...m].sort((a, b) => b[1] - a[1] || (a[0] === 'Türkçe' ? -1 : b[0] === 'Türkçe' ? 1 : a[0].localeCompare(b[0], 'tr'))).map(([d]) => d);
  }, [havuzlar.map((h) => h.havuz.map((p) => p.id).join('.')).join('|'), secilen?.kod]); // eslint-disable-line react-hooks/exhaustive-deps
  const dil = diller.includes(dilDegeri) ? dilDegeri : (diller[0] ?? '');

  const satir = havuzlar.map((h) => {
    const bursla = bursSuz(h);
    const ps = bursla.filter((p) => p.ogretimDili === dil).sort((a, b) => siraFarki(a.tabanSira, b.tabanSira));
    const p = ps[0] ?? null;
    const son = p ? sonYil(p, yillar) : null;
    const bursSayilari = new Map<string, number>();
    h.hepsi.forEach((x) => x.burs && !uolpMu(x) && bursSayilari.set(x.burs, (bursSayilari.get(x.burs) ?? 0) + 1));
    // Boş hücre neden boş: bölüm yok / bu burs türü yok / bu dilde yok / program var ama dolmadı.
    const neden = h.tur === 'yok' ? '–' : !bursla.length ? t('Bu türde yok') : !ps.length ? t('Bu dilde yok') : t('Dolmadı');
    return { ...h, bursla, ps, p, k: son?.k ?? 0, y: son?.y ?? 0, bursSayilari, neden };
  });
  const olmayan = satir.filter((x) => x.tur === 'yok').map((x) => x.u.kisa);

  const ucretYazisi = (x: (typeof satir)[number]) => {
    if (!x.p) return '–';
    const o = odenen(x.p);
    if (o === 0) return t('Ücretsiz');
    if (o === null) return x.tur === 'uolp' ? t('Ücretli (tutar YÖK Atlas’ta yok)') : '–';
    return `${sayi(o)} TL`;
  };
  const baslikAlti = (x: (typeof satir)[number]) =>
    [x.u.ilAd, x.tur === 'uolp' ? t('UOLP') : x.tur === 'acik' ? t('Açıköğretim') : '', x.p?.burs ? t(x.p.burs) : ''].filter(Boolean).join(' · ');

  return (
    <>
      <section className="kart" aria-labelledby="uk-bolum">
        <div className="kart-bas">
          <h2 id="uk-bolum">{t('{b} bu okullarda', { b: isim(bolum) })}</h2>
          <Link className="bl-bag" to={`/bolum/${bolumSlug(bolum)}`}>
            {t('Bölüm sayfası')} <span aria-hidden="true">→</span>
          </Link>
        </div>
        <div className="uk-burs">
          {secilen && (
            <div className="uk-burs-grup">
              <span id="uk-burs-et">{t('Burs türü:')}</span>
              <div className="seg-kucuk" role="group" aria-labelledby="uk-burs-et">
                {turler.map((b) => (
                  <button key={b.kod} type="button" aria-pressed={b.kod === secilen.kod} onClick={() => onBurs(b.kod)}>
                    {t(b.burs)}
                  </button>
                ))}
              </div>
            </div>
          )}
          {diller.length > 0 && (
            <div className="uk-burs-grup">
              <span id="uk-dil-et">{t('Öğretim dili:')}</span>
              <div className="seg-kucuk" role="group" aria-labelledby="uk-dil-et">
                {diller.map((d) => (
                  <button key={d} type="button" aria-pressed={d === dil} onClick={() => onDil(d)}>
                    {t(d)}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
        <p className="kart-alt">
          {t('Her sütunda okulun tek programı var, hiçbir sayı toplanmıyor.')}{' '}
          {secilen
            ? t('Vakıf okullarında {b}, {d} program gösteriliyor; devlet okullarında burs türü yok.', { b: t(secilen.burs), d: t(dil) })
            : t('Okulların {d} programı gösteriliyor.', { d: t(dil) })}
        </p>
        <Tablo
          unis={unis}
          baslikAlt={(u) => {
            const x = satir.find((z) => z.u.id === u.id);
            return x ? baslikAlti(x) : u.ilAd;
          }}
          satirlar={[
            {
              ad: t('Program'),
              hucreler: satir.map((x) => ({
                yazi: x.p ? `${isim(x.p.ad)}${x.ps.length > 1 ? ` ${t('(+{n} program daha)', { n: x.ps.length - 1 })}` : ''}` : x.tur === 'yok' ? t('Yok') : x.neden,
                bag: x.p ? `/program/${x.p.id}` : undefined,
              })),
            },
            {
              ad: t('Kontenjan'),
              tur: 'cubuk',
              hucreler: satir.map((x) => ({ yazi: x.p ? sayi(x.k) : '–', deger: x.p ? x.k : null })),
            },
            {
              ad: t('Taban sıra'),
              tur: 'en-kucuk',
              hucreler: satir.map((x) => ({ yazi: x.p?.tabanSira ? sayi(x.p.tabanSira) : x.neden, deger: x.p?.tabanSira })),
            },
            {
              ad: t('Taban puan'),
              tur: 'en-buyuk',
              hucreler: satir.map((x) => ({ yazi: x.p?.tabanPuan ? puanYaz(x.p.tabanPuan) : x.neden, deger: x.p?.tabanPuan })),
            },
            {
              ad: t('Doluluk'),
              tur: 'cubuk',
              hucreler: satir.map((x) => ({ yazi: x.k ? yuzde(x.y / x.k) : '–', deger: x.k ? x.y / x.k : null })),
            },
            { ad: t('Yıllık ücret'), hucreler: satir.map((x) => ({ yazi: ucretYazisi(x) })) },
            {
              ad: t('Okuldaki burs seçenekleri'),
              hucreler: satir.map((x) => ({
                yazi: !x.bursSayilari.size ? '–' : [...x.bursSayilari].map(([b, n]) => `${t(b)}${n > 1 ? ` (${n})` : ''}`).join(', '),
              })),
            },
            {
              ad: t('Okuldaki diller'),
              hucreler: satir.map((x) => ({ yazi: x.havuz.length ? [...new Set(x.havuz.map((p) => t(p.ogretimDili)))].join(', ') : '–' })),
            },
          ]}
        />
        {olmayan.length > 0 && <p className="kart-alt">{t('Bu bölüm şu okullarda yok: {l}.', { l: olmayan.join(', ') })}</p>}
        {satir.some((x) => x.tur === 'uolp') && (
          <p className="kart-alt">
            {t(
              'UOLP (Uluslararası Ortak Lisans Programı): öğrenimin bir kısmı yurt dışındaki ortak üniversitede geçer; devlet okulunda da ücretlidir. Bu okulların bu bölümde başka programı olmadığı için UOLP programı gösteriliyor: {l}.',
              { l: satir.filter((x) => x.tur === 'uolp').map((x) => x.u.kisa).join(', ') },
            )}
          </p>
        )}
        {satir.some((x) => x.disaridaUolp) && (
          <p className="kart-alt">
            {t('Şu okulların ayrıca UOLP programı var, tabloya katılmadı: {l}. Programlar sekmesinden bakabilirsin.', {
              l: satir
                .filter((x) => x.disaridaUolp)
                .map((x) => `${x.u.kisa} (${x.disaridaUolp})`)
                .join(', '),
            })}
          </p>
        )}
        {satir.some((x) => x.bursla.length > 1 || x.havuz.length > 1) && (
          <p className="uk-turler">
            {satir
              .filter((x) => x.havuz.length > 1)
              .map((x) => (
                <Link
                  key={x.u.id}
                  className="bl-bag"
                  to={`/karsilastir/programlar?p=${x.havuz
                    .slice()
                    .sort((a, b) => siraFarki(a.tabanSira, b.tabanSira))
                    .slice(0, 5)
                    .map((p) => p.id)
                    .join(',')}`}
                >
                  {t('{u}: bütün programlarını yan yana gör ({n})', { u: x.u.kisa, n: x.havuz.length })} <span aria-hidden="true">→</span>
                </Link>
              ))}
          </p>
        )}
        <p className="kart-alt">
          {t('Geçmiş yılların kontenjanı YÖK Atlas’ta yok; veritabanına eklenince kontenjanın yıllar içindeki değişimi de burada görünecek.')}
        </p>
      </section>

      {satir.some((x) => x.p) && (
        <TrendKarti
          satirlar={satir.map((x, i) => ({ u: x.u, p: x.p, i })).filter((x): x is { u: Uni; p: ProgramOzet; i: number } => !!x.p)}
          yillar={yillar}
          bursAdi={[secilen ? t(secilen.burs) : '', t(dil)].filter(Boolean).join(', ')}
        />
      )}
    </>
  );
}

/** Dört yılın taban sırası ya da puanı: bütün okullar tek grafikte, her biri kendi renginde. */
function TrendKarti({
  satirlar,
  yillar,
  bursAdi,
}: {
  satirlar: { u: Uni; p: ProgramOzet; i: number }[];
  yillar: Map<number, YilVerisi[]>;
  bursAdi: string | null;
}) {
  const r = useRenkler();
  const [olcu, setOlcu] = useState<'sira' | 'puan'>('sira');
  const ayarlar = useMemo(() => {
    const yilListesi = [...new Set(satirlar.flatMap(({ p }) => (yillar.get(p.id) ?? []).map((y) => y.yil)))].sort((a, b) => a - b);
    const deger = (y: YilVerisi | undefined) => (y ? (olcu === 'sira' ? y.tabanSira : y.tabanPuan) : null);
    const yaz = (v: number) => (olcu === 'sira' ? sayi(v) : puanYaz(v));
    return {
      ...temelAyarlar(r),
      tooltip: {
        ...(temelAyarlar(r).tooltip as object),
        trigger: 'axis',
        axisPointer: { type: 'line', lineStyle: { color: r.line } },
        valueFormatter: (v: number) => (v === null || v === undefined ? '–' : yaz(v)),
      },
      legend: {
        top: 0,
        left: 0,
        textStyle: { color: r.ink, fontSize: 13, fontWeight: 700 },
        itemWidth: 22,
        itemHeight: 10,
        icon: 'roundRect',
      },
      grid: { left: 8, right: 96, top: 48, bottom: 8, containLabel: true },
      xAxis: {
        type: 'category',
        boundaryGap: false,
        data: yilListesi.map(String),
        ...eksenStili(r),
        splitLine: { show: false },
      },
      // Sırada küçük sayı = daha zor; ekseni ters çeviriyoruz ki yukarı çıkan çizgi "girmek zorlaştı" demek olsun.
      // Sıralar çok farklı büyüklükte olabildiği için logaritmik eksen.
      yAxis:
        olcu === 'sira'
          ? {
              type: 'log',
              inverse: true,
              ...eksenStili(r),
              axisLabel: {
                ...eksenStili(r).axisLabel,
                formatter: (v: number) => sayi(v),
              },
            }
          : { type: 'value', scale: true, ...eksenStili(r) },
      series: satirlar.map(({ u, p, i }) => {
        const y = yillar.get(p.id) ?? [];
        const renk = renkGrafik(r, i);
        return {
          name: u.kisa,
          type: 'line',
          symbol: 'circle',
          symbolSize: 10,
          connectNulls: true,
          lineStyle: { width: 3, color: renk },
          itemStyle: { color: renk, borderColor: r.card, borderWidth: 2 },
          data: yilListesi.map((yil) => deger(y.find((x) => x.yil === yil))),
          endLabel: {
            show: true,
            color: renk,
            fontWeight: 700,
            fontSize: 13,
            formatter: (o: { value: number }) => (o.value ? yaz(o.value) : ''),
          },
          emphasis: { focus: 'series' },
          // Son yıldaki değerler birbirine yakınsa uç yazıları üst üste binmesin.
          labelLayout: { moveOverlap: 'shiftY' },
        };
      }),
    };
  }, [satirlar, yillar, olcu, r]);

  return (
    <section className="kart" aria-labelledby="uk-trend">
      <div className="kart-bas">
        <h2 id="uk-trend">{olcu === 'sira' ? t('Dört yılda taban sıra') : t('Dört yılda taban puan')}</h2>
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
        {olcu === 'sira'
          ? t('Her okulda tablodaki program. Çizgi yukarı çıkıyorsa girmek zorlaşmış demektir.')
          : t('Her okulda tablodaki program. Puan yükseldikçe girmek zorlaşır.')}
        {bursAdi && ` (${bursAdi})`}
      </p>
      <Grafik
        ayarlar={ayarlar}
        yukseklik={360}
        etiket={satirlar
          .map(
            ({ u, p }) =>
              `${u.kisa}: ${(yillar.get(p.id) ?? []).map((y) => `${y.yil} ${olcu === 'sira' ? sayi(y.tabanSira) : puanYaz(y.tabanPuan)}`).join(', ')}`,
          )
          .join('; ')}
      />
      <ul className="uk-programlar">
        {satirlar.map(({ u, p, i }) => (
          <li key={u.id} style={{ ['--c' as string]: RENK_CSS[i] }}>
            <span className="uk-nokta" aria-hidden="true" />
            <Link to={`/program/${p.id}`}>
              <b>{u.kisa}</b> <span>{isim(p.ad)}</span>
            </Link>
            {(() => {
              // Sırası (puanı) olmayan yıllar: program açıktı ama kontenjan dolmadı, çizgide nokta yok.
              const bos = (yillar.get(p.id) ?? []).filter((y) => (olcu === 'sira' ? y.tabanSira : y.tabanPuan) === null).map((y) => y.yil);
              return bos.length ? <small className="uk-dolmadi">{t('{y} yılında dolmadı', { y: bos.join(', ') })}</small> : null;
            })()}
          </li>
        ))}
      </ul>
    </section>
  );
}
