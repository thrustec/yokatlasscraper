import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { SayfaHatasi } from '../../components/Durum';
import { Kutucuk } from '../../components/Kutucuk';
import { sayi, t } from '../../i18n';
import { siraOzeti } from '../../lib/icgoruler';
import { kaynakYazisi } from '../../lib/kaynak';
import { doluSayilar } from '../../lib/sira';
import { IlSecici, ortanca, PanoBasligi, PanoIskeleti, PuanTuruSecici, suz, TurSecici, usePanoVerisi, useSuzgecler, yuzde } from './ortak';

interface Satir {
  id: number;
  ad: string;
  il: string;
  tur: string;
  program: number;
  kontenjan: number;
  doluluk: number | null;
  bosProgram: number;
  ortancaSira: number | null;
  zorlasan: number;
  kolaylasan: number;
}

type Anahtar = 'ad' | 'program' | 'kontenjan' | 'doluluk' | 'bosProgram' | 'ortancaSira' | 'zorlasan' | 'kolaylasan';

/** /panel/universite-karnesi (girişli) — her üniversite tek satırda: doluluk, boş kalan program, taban sıra ve yön. */
export function UniversiteKarnesi() {
  const { veri, hata } = usePanoVerisi();
  const s = useSuzgecler();
  const [sirala, setSirala] = useState<{ k: Anahtar; art: boolean }>({ k: 'program', art: false });
  const [arama, setArama] = useState('');
  const [hepsi, setHepsi] = useState(false);

  const satirlar = useMemo(() => {
    if (!veri) return [];
    const m = new Map<number, Satir & { siralar: number[]; k: number; y: number }>();
    for (const p of suz(veri.programlar, { pt: s.pt, tur: s.tur, il: s.il })) {
      const r = m.get(p.universiteId) ?? {
        id: p.universiteId,
        ad: p.universiteAd,
        il: p.ilAd,
        tur: p.tur,
        program: 0,
        kontenjan: 0,
        doluluk: null,
        bosProgram: 0,
        ortancaSira: null,
        zorlasan: 0,
        kolaylasan: 0,
        siralar: [],
        k: 0,
        y: 0,
      };
      r.program++;
      const yillar = veri.yillar.get(p.id) ?? [];
      const son = yillar[yillar.length - 1];
      const kont = son?.kontenjan ?? p.kontenjan;
      const yer = Math.min(son?.yerlesen ?? p.yerlesen, kont);
      r.kontenjan += kont;
      r.k += kont;
      r.y += yer;
      if (yer < kont) r.bosProgram++;
      if (p.tabanSira) r.siralar.push(p.tabanSira);
      const o = siraOzeti(yillar);
      if (o.sinif === 'zorlasiyor') r.zorlasan++;
      else if (o.sinif === 'kolaylasiyor') r.kolaylasan++;
      m.set(p.universiteId, r);
    }
    return [...m.values()].map((r) => ({ ...r, doluluk: r.k ? r.y / r.k : null, ortancaSira: doluSayilar(r.siralar).length ? ortanca(doluSayilar(r.siralar)) : null }));
  }, [veri, s.pt, s.tur, s.il]);

  const liste = useMemo(() => {
    const f = satirlar.filter((x) => !arama || t(x.ad).toLocaleLowerCase('tr').includes(arama.toLocaleLowerCase('tr')));
    const yon = sirala.art ? 1 : -1;
    return [...f].sort((a, b) => {
      if (sirala.k === 'ad') return -yon * a.ad.localeCompare(b.ad, 'tr');
      const x = a[sirala.k];
      const y = b[sirala.k];
      if (x === null) return 1;
      if (y === null) return -1;
      return (x - y) * yon;
    });
  }, [satirlar, sirala, arama]);
  const gorunen = hepsi ? liste : liste.slice(0, 30);

  if (hata) return <SayfaHatasi />;

  const baslik = (k: Anahtar, ad: string, sag = true) => (
    <th scope="col" className={sag ? 'sag' : undefined} aria-sort={sirala.k === k ? (sirala.art ? 'ascending' : 'descending') : 'none'}>
      <button type="button" onClick={() => setSirala((o) => ({ k, art: o.k === k ? !o.art : k === 'ad' }))}>
        {t(ad)} <span className="ok" aria-hidden="true">{sirala.k === k ? (sirala.art ? '▲' : '▼') : '↕'}</span>
      </button>
    </th>
  );

  return (
    <>
      <PanoBasligi baslik={t('Üniversite karnesi')} aciklama={t('Her üniversite tek satırda: doluluk, boş kalan program, taban sıra ve yönü.')} />
      <div className="filtreler">
        <PuanTuruSecici deger={s.pt} degistir={(v) => s.ayarla({ pt: v })} />
        <TurSecici deger={s.tur} degistir={(v) => s.ayarla({ tur: v })} />
        <IlSecici deger={s.il} degistir={(v) => s.ayarla({ il: v })} programlar={veri?.programlar ?? []} />
        <div className="f">
          <label htmlFor="uk-ara">{t('Üniversite ara')}</label>
          <input id="uk-ara" className="inp" value={arama} onChange={(e) => { setArama(e.target.value); setHepsi(false); }} placeholder={t('ör. Hacettepe')} />
        </div>
      </div>
      {!veri ? (
        <PanoIskeleti />
      ) : (
        <>
          <section className="kutucuklar dort" aria-label={t('Özet')}>
            <Kutucuk ikon="okul" deger={sayi(satirlar.length)} etiket={t('üniversite')} />
            <Kutucuk ikon="koltuk" deger={sayi(satirlar.reduce((a, x) => a + x.kontenjan, 0))} etiket={t('toplam kontenjan')} />
            <Kutucuk ikon="kisiler" deger={satirlar.length ? yuzde(satirlar.reduce((a, x) => a + (x.doluluk ?? 0) * x.kontenjan, 0) / Math.max(1, satirlar.reduce((a, x) => a + x.kontenjan, 0))) : '–'} etiket={t('ortalama doluluk')} />
            <Kutucuk ikon="bos" deger={sayi(satirlar.reduce((a, x) => a + x.bosProgram, 0))} etiket={t('programda boş yer kaldı')} />
          </section>
          <section className="kart" aria-labelledby="uk-tablo">
            <h2 id="uk-tablo">{t('Üniversiteler')}</h2>
            <p className="kart-alt">{t('Sütun başlığına basınca sıralanır. Zorlaşan ve kolaylaşan: taban sırası dört yılda belirgin yön tutturan program sayısı.')}</p>
            {liste.length === 0 ? (
              <p className="liste-bos">{t('Bu süzgeçle üniversite yok.')}</p>
            ) : (
              <div className="tablo-kap">
                <table className="tablo kucuk-tablo gb-tablo">
                  <caption className="gizli">{t('Üniversite karnesi')}</caption>
                  <thead>
                    <tr>
                      {baslik('ad', 'Üniversite', false)}
                      {baslik('program', 'Program')}
                      {baslik('kontenjan', 'Kontenjan')}
                      {baslik('doluluk', 'Doluluk')}
                      {baslik('bosProgram', 'Boş kalan program')}
                      {baslik('ortancaSira', 'Ortanca taban sıra')}
                      {baslik('zorlasan', 'Zorlaşan')}
                      {baslik('kolaylasan', 'Kolaylaşan')}
                    </tr>
                  </thead>
                  <tbody>
                    {gorunen.map((x) => (
                      <tr key={x.id}>
                        <th scope="row">
                          <Link to={`/universite/${x.id}`}>{t(x.ad)}</Link>
                          <small className="tur">{x.il} · {t(x.tur)}</small>
                        </th>
                        <td className="sag num">{sayi(x.program)}</td>
                        <td className="sag num">{sayi(x.kontenjan)}</td>
                        <td className="sag num">{x.doluluk === null ? '–' : yuzde(x.doluluk)}</td>
                        <td className="sag num">{sayi(x.bosProgram)}</td>
                        <td className="sag num">{x.ortancaSira === null ? '–' : sayi(x.ortancaSira)}</td>
                        <td className="sag num">{sayi(x.zorlasan)}</td>
                        <td className="sag num">{sayi(x.kolaylasan)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {!hepsi && liste.length > 30 && (
              <div className="daha">
                <button type="button" className="btn alt" onClick={() => setHepsi(true)}>
                  {t('Hepsini göster ({n})', { n: sayi(liste.length) })}
                </button>
              </div>
            )}
          </section>
          <p className="kaynak">{kaynakYazisi('YÖK Atlas')}</p>
        </>
      )}
    </>
  );
}
