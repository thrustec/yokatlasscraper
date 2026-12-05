import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { programlariGetir, universiteleriGetir } from '../../api/katalog';
import { SayfaHatasi } from '../../components/Durum';
import { UniGorsel } from '../../components/UniGorsel';
import { Ikon } from '../../components/Ikon';
import { SiteBasligi } from '../../components/SiteBasligi';
import type { UniversiteOzet } from '../../data/tipler';
import { useVeri } from '../../data/useVeri';
import { sayi, t } from '../../i18n';
import { kampusSvg } from '../../lib/kampus';
import { sade } from '../../lib/metin';
import { kaynakYazisi } from '../../lib/kaynak';

interface UniKart extends UniversiteOzet {
  programSayisi: number;
  kontenjan: number;
}

type Siralama = 'ad' | 'program' | 'kontenjan';
const SAYFA = 24;

/** /universiteler — bütün üniversiteler; ara, şehir ve türe göre süz, birine dokun, sayfası açılsın. */
export function UniversitelerSayfasi() {
  const [p, setP] = useSearchParams();
  const q = p.get('q') ?? '';
  const tur = p.get('tur') ?? '';
  const il = Number(p.get('il')) || 0;
  const sirala = (p.get('s') as Siralama) || 'ad';
  const [goster, setGoster] = useState(SAYFA);

  const ayarla = (degisen: Record<string, string>) => {
    const yeni = new URLSearchParams(p);
    Object.entries(degisen).forEach(([k, v]) => (v ? yeni.set(k, v) : yeni.delete(k)));
    setP(yeni, { replace: true });
    setGoster(SAYFA);
  };

  useEffect(() => {
    document.title = `${t('Üniversiteler')} · ÜniRota`;
    window.scrollTo(0, 0);
    return () => {
      document.title = 'ÜniRota';
    };
  }, []);

  const { veri, hata } = useVeri(async () => {
    const [us, ps] = await Promise.all([universiteleriGetir(), programlariGetir()]);
    const m = new Map<number, { p: number; k: number }>();
    ps.forEach((x) => {
      const o = m.get(x.universiteId) ?? { p: 0, k: 0 };
      o.p++;
      o.k += x.kontenjan;
      m.set(x.universiteId, o);
    });
    return us.map<UniKart>((u) => ({ ...u, programSayisi: m.get(u.id)?.p ?? 0, kontenjan: m.get(u.id)?.k ?? 0 }));
  }, []);

  const iller = useMemo(() => {
    const m = new Map<number, string>();
    (veri ?? []).forEach((u) => m.set(u.il, u.ilAd));
    return [...m].sort((a, b) => a[1].localeCompare(b[1], 'tr'));
  }, [veri]);

  const liste = useMemo(() => {
    const k = sade(q);
    const l = (veri ?? []).filter(
      (u) => (!tur || u.tur === tur) && (!il || u.il === il) && (!k || sade(`${u.ad} ${u.kisa} ${u.ilAd}`).includes(k)),
    );
    if (sirala === 'program') l.sort((a, b) => b.programSayisi - a.programSayisi);
    else if (sirala === 'kontenjan') l.sort((a, b) => b.kontenjan - a.kontenjan);
    else l.sort((a, b) => a.ad.localeCompare(b.ad, 'tr'));
    return l;
  }, [veri, q, tur, il, sirala]);

  if (hata) return <SayfaHatasi />;

  return (
    <>
      <SiteBasligi />
      <main className="sayfa universiteler">
        <header className="ara-bas">
          <h1>{t('Üniversiteler')}</h1>
          <p className="kart-alt">{t('Birine dokun, sayfası açılsın: bölümleri, kontenjanı, kampüsü.')}</p>
        </header>

        <section className="filtreler" aria-label={t('Süzgeçler')}>
          <div className="f uni-ara">
            <label htmlFor="u-q">{t('Üniversite ara')}</label>
            <input
              id="u-q"
              className="inp"
              type="search"
              placeholder={t('Örnek: ODTÜ, Ege, İzmir')}
              value={q}
              onChange={(e) => ayarla({ q: e.target.value })}
            />
          </div>
          <div className="f">
            <span className="lb" id="u-tur">
              {t('Tür')}
            </span>
            <div className="seg-kucuk" role="group" aria-labelledby="u-tur">
              {(['', 'Devlet', 'Vakıf'] as const).map((x) => (
                <button key={x || 'hepsi'} type="button" aria-pressed={tur === x} onClick={() => ayarla({ tur: x })}>
                  {x ? t(x) : t('Hepsi')}
                </button>
              ))}
            </div>
          </div>
          <div className="f">
            <label htmlFor="u-il">{t('Şehir')}</label>
            <div className="selw">
              <select id="u-il" className="inp" value={il || ''} onChange={(e) => ayarla({ il: e.target.value })}>
                <option value="">{t('Tüm şehirler')}</option>
                {iller.map(([plaka, ad]) => (
                  <option key={plaka} value={plaka}>
                    {ad}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="f">
            <label htmlFor="u-s">{t('Sırala')}</label>
            <div className="selw">
              <select id="u-s" className="inp" value={sirala} onChange={(e) => ayarla({ s: e.target.value === 'ad' ? '' : e.target.value })}>
                <option value="ad">{t('Ada göre')}</option>
                <option value="program">{t('En çok program')}</option>
                <option value="kontenjan">{t('En çok kontenjan')}</option>
              </select>
            </div>
          </div>
        </section>

        <h2 className="uni-sayi" aria-live="polite">
          {veri ? t('{n} üniversite', { n: sayi(liste.length) }) : t('Yükleniyor…')}
        </h2>

        {!veri ? (
          <div className="uni-izgara">
            {Array.from({ length: 8 }, (_, i) => (
              <div key={i} className="iskelet" style={{ height: 230 }} />
            ))}
          </div>
        ) : liste.length === 0 ? (
          <p className="kart liste-bos">{t('Bu süzgeçlerle üniversite yok.')}</p>
        ) : (
          <ul className="uni-izgara">
            {liste.slice(0, goster).map((u) => (
              <UniversiteKarti key={u.id} u={u} />
            ))}
          </ul>
        )}

        {liste.length > goster && (
          <div className="daha">
            <button type="button" className="btn alt" onClick={() => setGoster((g) => g + SAYFA)}>
              {t('Daha fazla göster')}
            </button>
            <span>{t('{n} üniversitenin {g} tanesi', { n: sayi(liste.length), g: sayi(goster) })}</span>
          </div>
        )}
        <p className="kaynak">{kaynakYazisi('YÖK Atlas')}</p>
      </main>
    </>
  );
}

function UniversiteKarti({ u }: { u: UniKart }) {
  const resim = useMemo(() => ({ __html: kampusSvg({ id: u.id, short: u.kisa }, true) }), [u.id, u.kisa]);
  return (
    <li>
      <Link className={`uni-kart${u.tur === 'Vakıf' ? ' v' : ''}`} to={`/universite/${u.id}`}>
        <span className="uni-kart-resim">
          <span aria-hidden="true" dangerouslySetInnerHTML={resim} />
          <UniGorsel id={u.id} tur="foto" ad={u.ad} liste />
          <UniGorsel id={u.id} tur="logo" ad={u.ad} liste />
        </span>
        <span className="uni-kart-metin">
          <span className="uni-kart-rozet">{t(u.tur)}</span>
          <b>{u.ad}</b>
          <small>
            <Ikon ad="harita" boyut={16} /> {u.ilAd}
          </small>
          <small className="num">
            {t('{p} program · {k} kontenjan', { p: sayi(u.programSayisi), k: sayi(u.kontenjan) })}
          </small>
        </span>
      </Link>
    </li>
  );
}
