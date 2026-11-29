import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { illeriGetir, programlariGetir, universiteleriGetir } from '../../api/katalog';
import { useOturum } from '../../auth/OturumContext';
import { Ikon } from '../../components/Ikon';
import { SiteBasligi } from '../../components/SiteBasligi';
import { PT_ADI, PUAN_TURLERI } from '../../data/sabitler';
import type { ProgramOzet, PuanTuru } from '../../data/tipler';
import { useVeri } from '../../data/useVeri';
import { DIL, puanYaz, sayi, t } from '../../i18n';
import { aramayiAnla } from '../../lib/aramaAnlama';
import { bolumOzetleri } from '../../lib/bolumler';
import { dolulukOrani } from '../../lib/sira';
import { SecimKutusu } from '../../components/SecimKutusu';
import { Secilenler } from '../../components/Secilenler';
import { csvYap, dosyaIndir } from '../../lib/disaAktar';
import { dilListesi, sade, sayiOku } from '../../lib/metin';

type Siralama = 'tabanSira' | 'tabanPuan' | 'kontenjan' | 'ad' | 'universiteAd';
/** Doluluk süzgeci: tamamen dolan, yeri boş kalan, yarısı bile dolmayan programlar. */
type Doluluk = '' | 'tam' | 'bos' | 'yari';
const SAYFA = 40;

/**
 * /ara: bölüm, üniversite ve şehir araması + filtreler.
 * Bütün filtreler herkese açık: puan türü, üniversite türü, şehirler (birden çok), taban sırası ve taban puanı
 * aralığı, burs, öğretim dili, kontenjan, doluluk, ücret aralığı. Dışa aktarma giriş ister.
 * Aramaya yazılan "vakıf", "İngilizce", "tam burslu" gibi kelimeler filtre olarak anlaşılır (lib/aramaAnlama.ts).
 * Filtreler adres satırında (?q=...&pt=SAY&il=34,6) durur, böylece bağlantı paylaşılabilir.
 */
export function AramaSayfasi() {
  const [p, setP] = useSearchParams();
  const { kullanici } = useOturum();
  const programlar = useVeri(programlariGetir, []);
  const unis = useVeri(universiteleriGetir, []);
  const ilVerisi = useVeri(illeriGetir, []);

  const q = p.get('q') ?? '';
  const pt = (p.get('pt') ?? '') as PuanTuru | '';
  const tur = p.get('tur') ?? '';
  const ilDegeri = p.get('il') ?? '';
  const iller = useMemo(() => [...new Set(ilDegeri.split(',').map(Number).filter((x) => Number.isInteger(x) && x > 0))], [ilDegeri]);
  const min = sayiOku(p.get('min'));
  const max = sayiOku(p.get('max'));
  const pmin = sayiOku(p.get('pmin'));
  const pmax = sayiOku(p.get('pmax'));
  const umin = sayiOku(p.get('umin'));
  const umax = sayiOku(p.get('umax'));
  const dol = (p.get('dol') ?? '') as Doluluk;
  const burs = p.get('burs') ?? '';
  const dil = p.get('dil') ?? '';
  const kmin = sayiOku(p.get('kmin'));
  const sirala = (p.get('s') ?? 'tabanSira') as Siralama;
  const ters = p.get('ters') === '1';

  const [yazi, setYazi] = useState(q);
  const [goster, setGoster] = useState(SAYFA);
  useEffect(() => setYazi(q), [q]);
  useEffect(() => setGoster(SAYFA), [p]);
  useEffect(() => {
    document.title = `${t('Ara')} · ÜniRota`;
    return () => {
      document.title = 'ÜniRota';
    };
  }, []);

  /** Bir ya da birkaç filtreyi değiştirir; boş değerler adresten silinir. */
  function ayarla(degerler: Record<string, string | number | null>) {
    const yeni = new URLSearchParams(p);
    for (const [k, v] of Object.entries(degerler)) {
      if (v === null || v === '' || v === 0) yeni.delete(k);
      else yeni.set(k, String(v));
    }
    setP(yeni, { replace: true });
  }

  // Yazarken her harfte değil, kısa bir duraklamadan sonra ara.
  useEffect(() => {
    if (yazi === q) return;
    const z = setTimeout(() => ayarla({ q: yazi.trim() }), 250);
    return () => clearTimeout(z);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [yazi]);

  // Öğretim dilleri veriden gelir (Türkçe, İngilizce, Almanca, Fransızca ...).
  const diller = useMemo(() => dilListesi(programlar.veri ?? []), [programlar.veri]);
  // "vakıf", "İngilizce", "tam burslu" gibi kelimeler filtreye çevrilir; kalan kelimeler adlarda aranır.
  const anlam = useMemo(() => aramayiAnla(q, diller), [q, diller]);
  const kelimeler = useMemo(() => anlam.kalan.split(/\s+/).filter(Boolean), [anlam]);
  const etkinTur = tur || anlam.tur || '';
  const etkinBurs = burs || anlam.burs || '';
  const etkinDil = dil || anlam.dil || '';
  const eslesir = (metin: string) => kelimeler.every((k) => metin.includes(k));

  const sonuc = useMemo(() => {
    const liste = (programlar.veri ?? []).filter((x) => {
      if (pt && x.puanTuru !== pt) return false;
      if (etkinTur && x.tur !== etkinTur) return false;
      if (iller.length && !iller.includes(x.il)) return false;
      if (min !== null && (x.tabanSira === null || x.tabanSira < min)) return false;
      if (max !== null && (x.tabanSira === null || x.tabanSira > max)) return false;
      if (pmin !== null && (x.tabanPuan === null || x.tabanPuan < pmin)) return false;
      if (pmax !== null && (x.tabanPuan === null || x.tabanPuan > pmax)) return false;
      if (etkinBurs && x.burs !== etkinBurs) return false;
      if (etkinDil && x.ogretimDili !== etkinDil) return false;
      if (kmin !== null && x.kontenjan < kmin) return false;
      if (dol) {
        const d = dolulukOrani(x);
        if (d === null) return false;
        if (dol === 'tam' && d < 1) return false;
        if (dol === 'bos' && d >= 1) return false;
        if (dol === 'yari' && d >= 0.5) return false;
      }
      if (umin !== null || umax !== null) {
        // Devlet ve tam burslu programlar ücretsiz (0 TL) sayılır; ücreti bilinmeyen vakıf programı dışarıda kalır.
        const u = x.tur === 'Devlet' || x.burs === 'Tam burslu' ? 0 : x.ucret;
        if (u === null) return false;
        if (umin !== null && u < umin) return false;
        if (umax !== null && u > umax) return false;
      }
      if (kelimeler.length) {
        const m = sade(`${x.ad} ${DIL === 'en' ? t(x.ad) : ''} ${x.universiteAd} ${x.universiteKisa} ${x.ilAd}`);
        if (!eslesir(m)) return false;
      }
      return true;
    });
    const yon = ters ? -1 : 1;
    liste.sort((a, b) => {
      const x = a[sirala];
      const y = b[sirala];
      // Boş değerler (ör. kimsenin yerleşmediği programın taban sırası) yön ne olursa olsun en sonda.
      if (x === null || y === null) return x === y ? 0 : x === null ? 1 : -1;
      if (typeof x === 'number' && typeof y === 'number') return (x - y) * yon;
      return String(sirala === 'ad' ? t(String(x)) : x).localeCompare(String(sirala === 'ad' ? t(String(y)) : y), 'tr') * yon;
    });
    return liste;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [programlar.veri, kelimeler, pt, etkinTur, iller, min, max, pmin, pmax, etkinBurs, etkinDil, kmin, dol, umin, umax, sirala, ters]);

  const uniSonuc = useMemo(
    () => (kelimeler.length ? (unis.veri ?? []).filter((u) => eslesir(sade(`${u.ad} ${u.kisa} ${u.ilAd}`))).slice(0, 8) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [unis.veri, kelimeler],
  );
  const ilSonuc = useMemo(
    () => (kelimeler.length ? (ilVerisi.veri ?? []).filter((x) => eslesir(sade(x.ad))).slice(0, 6) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ilVerisi.veri, kelimeler],
  );
  // Bölüm adı yazılınca o bölümün sayfasına giden kart (bütün okulları, haritası, sıraları).
  const bolumler = useMemo(() => bolumOzetleri(programlar.veri ?? []), [programlar.veri]);
  const bolumSonuc = useMemo(() => {
    if (!kelimeler.length) return [];
    const tam = sade(kelimeler.join(' '));
    return bolumler
      .filter((b) => eslesir(sade(`${b.ad} ${DIL === 'en' ? t(b.ad) : ''}`)))
      .sort((a, b) => Number(sade(b.ad) === tam) - Number(sade(a.ad) === tam) || b.programSayisi - a.programSayisi)
      .slice(0, 4);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bolumler, kelimeler]);
  const ilListesi = useMemo(() => (ilVerisi.veri ?? []).slice().sort((a, b) => a.ad.localeCompare(b.ad, 'tr')), [ilVerisi.veri]);
  const ilAdi = useMemo(() => new Map(ilListesi.map((x) => [x.plaka, x.ad])), [ilListesi]);
  const illeriAyarla = (l: number[]) => ayarla({ il: l.join(',') });

  const filtreSayisi = [pt, tur, iller.length, min, max, pmin, pmax, burs, dil, kmin, dol, umin, umax].filter((v) => v !== '' && v !== 0 && v !== null).length;
  const anlasilanlar = [
    !tur && anlam.tur ? { ad: t(anlam.tur), k: 'tur', v: anlam.tur } : null,
    !burs && anlam.burs ? { ad: t(anlam.burs), k: 'burs', v: anlam.burs } : null,
    !dil && anlam.dil ? { ad: t(anlam.dil), k: 'dil', v: anlam.dil } : null,
  ].filter((x): x is { ad: string; k: string; v: string } => !!x);

  function siralamaDegistir(s: Siralama) {
    if (s === sirala) ayarla({ ters: ters ? null : '1' });
    // Taban puanında büyük olan önce gelsin ki iki sıralama da 'girmesi en zor önce' olsun.
    else ayarla({ s: s === 'tabanSira' ? null : s, ters: s === 'tabanPuan' ? '1' : null });
  }

  function disaAktar(bicim: 'csv' | 'json') {
    const ad = `unirota-programlar-${new Date().toISOString().slice(0, 10)}`;
    if (bicim === 'json') {
      dosyaIndir(`${ad}.json`, JSON.stringify(sonuc, null, 2), 'application/json');
      return;
    }
    const basliklar = [t('Program'), t('Üniversite'), t('Şehir'), t('Tür'), t('Puan türü'), t('Taban sıra'), t('Taban puan'), t('Kontenjan'), t('Yerleşen'), t('Doluluk (%)'), t('Burs'), t('Öğretim dili'), t('Ücret (TL)')];
    const satirlar = sonuc.map((x) => {
      const d = dolulukOrani(x);
      return [t(x.ad), x.universiteAd, x.ilAd, t(x.tur), t(PT_ADI[x.puanTuru]), x.tabanSira, x.tabanPuan === null ? null : puanYaz(x.tabanPuan), x.kontenjan, x.yerlesen, d === null ? null : Math.round(d * 100), x.burs ? t(x.burs) : '', t(x.ogretimDili), x.ucret];
    });
    dosyaIndir(`${ad}.csv`, csvYap(basliklar, satirlar, DIL === 'en' ? ',' : ';'), 'text/csv;charset=utf-8');
  }

  const yukleniyor = programlar.yukleniyor;
  const SiraBasligi = ({ s, children, sag }: { s: Siralama; children: string; sag?: boolean }) => (
    <th scope="col" className={sag ? 'sag' : undefined} aria-sort={sirala === s ? (ters ? 'descending' : 'ascending') : 'none'}>
      <button type="button" onClick={() => siralamaDegistir(s)}>
        {children}
        <span className="ok" aria-hidden="true">
          {sirala === s ? (ters ? '↓' : '↑') : '↕'}
        </span>
      </button>
    </th>
  );

  return (
    <>
      <SiteBasligi />
      <main className="sayfa ara">
        <header className="ara-bas">
          <h1>{t('Ne arıyorsun?')}</h1>
          <div className="ara-kutu">
            <Ikon ad="ara" boyut={26} />
            <label htmlFor="ara-q" className="gizli">
              {t('Bölüm, üniversite ya da şehir')}
            </label>
            <input
              id="ara-q"
              className="inp"
              type="search"
              placeholder={t('Bölüm, üniversite ya da şehir')}
              value={yazi}
              onChange={(e) => setYazi(e.target.value)}
              autoComplete="off"
            />
          </div>
        </header>

        <section className="filtreler" aria-label={t('Filtreler')}>
          <div className="f">
            <span className="lb" id="f-pt">
              {t('Puan türü')}
            </span>
            <div className="seg-kucuk" role="group" aria-labelledby="f-pt">
              <button type="button" aria-pressed={!pt} onClick={() => ayarla({ pt: null })}>
                {t('Hepsi')}
              </button>
              {PUAN_TURLERI.map((x) => (
                <button key={x} type="button" aria-pressed={pt === x} onClick={() => ayarla({ pt: x })} title={t(PT_ADI[x])}>
                  {t(PT_ADI[x])}
                </button>
              ))}
            </div>
          </div>
          <div className="f">
            <span className="lb" id="f-tur">
              {t('Üniversite')}
            </span>
            <div className="seg-kucuk" role="group" aria-labelledby="f-tur">
              <button type="button" aria-pressed={!tur} onClick={() => ayarla({ tur: null })}>
                {t('Hepsi')}
              </button>
              <button type="button" aria-pressed={tur === 'Devlet'} onClick={() => ayarla({ tur: 'Devlet' })}>
                {t('Devlet')}
              </button>
              <button type="button" aria-pressed={tur === 'Vakıf'} onClick={() => ayarla({ tur: 'Vakıf' })}>
                {t('Vakıf')}
              </button>
            </div>
          </div>
          <div className="f ara-iller">
            <label htmlFor="f-il">{t('Şehirler')}</label>
            <SecimKutusu
              id="f-il"
              secenekler={ilListesi.map((x) => ({ deger: String(x.plaka), ad: x.ad, ek: sayi(x.programSayisi) }))}
              deger=""
              onSec={(v) => v && illeriAyarla([...iller, Number(v)])}
              yerTutucu={iller.length ? t('Bir şehir daha ekle') : t('Tüm şehirler')}
              gizle={new Set(iller.map(String))}
              temizlenir={false}
            />
            <Secilenler
              etiket={t('Seçtiğin şehirler')}
              ogeler={iller.map((x) => ({ k: String(x), ad: ilAdi.get(x) ?? String(x) }))}
              cikar={(k) => illeriAyarla(iller.filter((x) => x !== Number(k)))}
              temizle={() => illeriAyarla([])}
            />
          </div>
          <div className="f aralik">
            <span className="lb" id="f-sira">
              {t('Taban sırası')}
            </span>
            <div role="group" aria-labelledby="f-sira">
              <SayiKutusu id="f-min" etiket={t('En az')} deger={min} onDegis={(v) => ayarla({ min: v })} />
              <span aria-hidden="true">–</span>
              <SayiKutusu id="f-max" etiket={t('En fazla')} deger={max} onDegis={(v) => ayarla({ max: v })} />
            </div>
          </div>
          <div className="f aralik">
            <span className="lb" id="f-puan">
              {t('Taban puanı')}
            </span>
            <div role="group" aria-labelledby="f-puan">
              <SayiKutusu id="f-pmin" etiket={t('En az')} deger={pmin} onDegis={(v) => ayarla({ pmin: v })} />
              <span aria-hidden="true">–</span>
              <SayiKutusu id="f-pmax" etiket={t('En fazla')} deger={pmax} onDegis={(v) => ayarla({ pmax: v })} />
            </div>
          </div>

          <div className="f">
            <label htmlFor="f-burs">{t('Burs')}</label>
            <div className="selw">
              <select id="f-burs" className="inp" value={burs} onChange={(e) => ayarla({ burs: e.target.value })}>
                <option value="">{t('Hepsi')}</option>
                {['Tam burslu', '%50 indirimli', '%25 indirimli', 'Ücretli'].map((b) => (
                  <option key={b} value={b}>
                    {t(b)}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="f">
            <label htmlFor="f-dil">{t('Öğretim dili')}</label>
            <div className="selw">
              <select id="f-dil" className="inp" value={dil} onChange={(e) => ayarla({ dil: e.target.value })}>
                <option value="">{t('Hepsi')}</option>
                {diller.map((d) => (
                  <option key={d} value={d}>
                    {t(d)}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="f">
            <label htmlFor="f-kmin">{t('Kontenjan en az')}</label>
            <SayiKutusu id="f-kmin" etiket="" deger={kmin} onDegis={(v) => ayarla({ kmin: v })} />
          </div>
          <div className="f">
            <label htmlFor="f-dol">{t('Doluluk (bu yıl)')}</label>
            <div className="selw">
              <select id="f-dol" className="inp" value={dol} onChange={(e) => ayarla({ dol: e.target.value })}>
                <option value="">{t('Hepsi')}</option>
                <option value="tam">{t('Bütün yerleri doldu')}</option>
                <option value="bos">{t('Boş yer kaldı')}</option>
                <option value="yari">{t('Yarısı bile dolmadı')}</option>
              </select>
            </div>
          </div>
          <div className="f aralik">
            <span className="lb" id="f-ucret">
              {t('Yıllık ücret (TL)')}
            </span>
            <div role="group" aria-labelledby="f-ucret">
              <SayiKutusu id="f-umin" etiket={t('En az')} deger={umin} onDegis={(v) => ayarla({ umin: v })} />
              <span aria-hidden="true">–</span>
              <SayiKutusu id="f-umax" etiket={t('En fazla')} deger={umax} onDegis={(v) => ayarla({ umax: v })} />
            </div>
          </div>

          {filtreSayisi > 0 && (
            <button
              type="button"
              className="filtre-temizle"
              onClick={() =>
                ayarla({ pt: null, tur: null, il: null, min: null, max: null, pmin: null, pmax: null, burs: null, dil: null, kmin: null, dol: null, umin: null, umax: null })
              }
            >
              {t('Filtreleri temizle')} ({filtreSayisi})
            </button>
          )}
        </section>

        {anlasilanlar.length > 0 && (
          <p className="ara-anlam" aria-live="polite">
            {t('Aramandan filtre olarak anladıklarımız:')}{' '}
            {anlasilanlar.map((a) => (
              <b key={a.k} className="rozet">
                {a.ad}
              </b>
            ))}
          </p>
        )}

        {(bolumSonuc.length > 0 || uniSonuc.length > 0 || ilSonuc.length > 0) && (
          <section className="ara-kartlar" aria-label={t('Bölümler, üniversiteler ve şehirler')}>
            {bolumSonuc.map((b) => (
              <Link key={'b' + b.slug} className="ara-kart bolum" to={`/bolum/${b.slug}`}>
                <span className="ara-kart-ikon">
                  <Ikon ad="kitap" />
                </span>
                <span>
                  <b>{t(b.ad)}</b>
                  <small>{t('Bölüm sayfası · {u} üniversite, {i} şehir', { u: sayi(b.universiteSayisi), i: sayi(b.ilSayisi) })}</small>
                </span>
              </Link>
            ))}
            {ilSonuc.map((x) => (
              <Link key={'il' + x.plaka} className="ara-kart il" to={`/#il-${x.plaka}`}>
                <span className="ara-kart-ikon">
                  <Ikon ad="harita" />
                </span>
                <span>
                  <b>{x.ad}</b>
                  <small>
                    {t('{u} üniversite · {p} program', { u: x.universiteSayisi, p: sayi(x.programSayisi) })}
                  </small>
                </span>
              </Link>
            ))}
            {uniSonuc.map((u) => (
              <Link key={'u' + u.id} className={`ara-kart uni${u.tur === 'Vakıf' ? ' v' : ''}`} to={`/universite/${u.id}`}>
                <span className="ara-kart-ikon">
                  <Ikon ad="okul" />
                </span>
                <span>
                  <b>{u.ad}</b>
                  <small>
                    {t(u.tur)} · {u.ilAd}
                  </small>
                </span>
              </Link>
            ))}
          </section>
        )}

        <section className="ara-sonuc" aria-labelledby="ara-sonuc-baslik">
          <div className="ara-sonuc-bas">
            <h2 id="ara-sonuc-baslik" aria-live="polite">
              {yukleniyor ? t('Yükleniyor…') : t('{n} program', { n: sayi(sonuc.length) })}
            </h2>
            {/* Bütün veri herkese açık; toplu indirme giriş yapanlara (merve, 17 Kasım). */}
            {sonuc.length > 0 &&
              (kullanici ? (
                <div className="disa">
                  <span>{t('Dışa aktar')}:</span>
                  <button type="button" className="btn alt kucuk" onClick={() => disaAktar('csv')}>
                    <Ikon ad="indir" boyut={18} /> CSV / Excel
                  </button>
                  <button type="button" className="btn alt kucuk" onClick={() => disaAktar('json')}>
                    <Ikon ad="indir" boyut={18} /> JSON
                  </button>
                </div>
              ) : (
                <Link className="btn alt kucuk disa-giris" to="/giris" state={{ geri: '/ara?' + p.toString() }}>
                  <Ikon ad="kilit" boyut={18} /> {t('İndirmek için giriş yap')}
                </Link>
              ))}
          </div>

          {!yukleniyor && sonuc.length === 0 ? (
            <div className="bos-durum">
              <p>{t('Bu filtrelerle program bulunamadı. Bir filtreyi kaldırmayı dene.')}</p>
            </div>
          ) : (
            <div className="tablo-kap">
              <table className="tablo">
                <thead>
                  <tr>
                    <SiraBasligi s="ad">{t('Program')}</SiraBasligi>
                    <SiraBasligi s="universiteAd">{t('Üniversite')}</SiraBasligi>
                    <th scope="col">{t('Puan türü')}</th>
                    <th scope="col">{t('Burs')}</th>
                    <SiraBasligi s="kontenjan" sag>
                      {t('Kontenjan')}
                    </SiraBasligi>
                    <SiraBasligi s="tabanSira" sag>
                      {t('Taban sıra')}
                    </SiraBasligi>
                    <SiraBasligi s="tabanPuan" sag>
                      {t('Taban puan')}
                    </SiraBasligi>
                  </tr>
                </thead>
                <tbody>
                  {sonuc.slice(0, goster).map((x) => (
                    <ProgramSatiri key={x.id} x={x} />
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {sonuc.length > goster && (
            <div className="daha">
              <button type="button" className="btn alt" onClick={() => setGoster(goster + SAYFA)}>
                {t('Daha fazla göster')}
              </button>
              <span>{t('{n} programın {k} tanesi', { n: sayi(sonuc.length), k: sayi(goster) })}</span>
            </div>
          )}
        </section>

      </main>
    </>
  );
}

function ProgramSatiri({ x }: { x: ProgramOzet }) {
  return (
    <tr>
      <td data-etiket={t('Program')}>
        <Link className="satir-baslik" to={`/program/${x.id}`}>
          {t(x.ad)}
        </Link>
        {x.ogretimDili !== 'Türkçe' && <span className="rozet">{t(x.ogretimDili)}</span>}
      </td>
      <td data-etiket={t('Üniversite')}>
        <Link to={`/universite/${x.universiteId}`}>{x.universiteAd}</Link>
        <small className={`tur${x.tur === 'Vakıf' ? ' v' : ''}`}>
          {t(x.tur)} · {x.ilAd}
        </small>
      </td>
      <td data-etiket={t('Puan türü')}>{x.puanTuru}</td>
      <td data-etiket={t('Burs')}>{x.burs ? t(x.burs) : '–'}</td>
      <td data-etiket={t('Kontenjan')} className="sag num">
        {sayi(x.kontenjan)}
      </td>
      <td data-etiket={t('Taban sıra')} className="sag num guclu">
        {sayi(x.tabanSira)}
      </td>
      <td data-etiket={t('Taban puan')} className="sag num">
        {puanYaz(x.tabanPuan)}
      </td>
    </tr>
  );
}

/** Binlik ayraçla yazılan sayı kutusu. Kutudan çıkınca ya da Enter'a basınca filtreyi uygular. */
function SayiKutusu({ id, etiket, deger, onDegis }: { id: string; etiket: string; deger: number | null; onDegis: (v: number | null) => void }) {
  const [yazi, setYazi] = useState(deger === null ? '' : sayi(deger));
  useEffect(() => setYazi(deger === null ? '' : sayi(deger)), [deger]);
  const uygula = () => {
    const v = sayiOku(yazi);
    if (v !== deger) onDegis(v);
  };
  return (
    <input
      id={id}
      className="inp num"
      inputMode="numeric"
      placeholder={etiket}
      aria-label={etiket || undefined}
      value={yazi}
      onChange={(e) => {
        const v = sayiOku(e.target.value);
        setYazi(v === null ? '' : sayi(Math.min(v, 9_999_999)));
      }}
      onBlur={uygula}
      onKeyDown={(e) => e.key === 'Enter' && uygula()}
    />
  );
}
