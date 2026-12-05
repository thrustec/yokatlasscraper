import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { SayfaHatasi } from '../../components/Durum';
import { Kutucuk } from '../../components/Kutucuk';
import { SiteBasligi } from '../../components/SiteBasligi';
import type { ProgramOzet } from '../../data/tipler';
import { sayi, t, isim } from '../../i18n';
import { kaynakYazisi } from '../../lib/kaynak';
import { programEkleri } from '../../lib/bolumler';
import { IlSecici, PanoBasligi, PanoIskeleti, PuanTuruSecici, suz, TurSecici, usePanoVerisi, useSuzgecler } from '../panel/ortak';

/**
 * /yeni-programlar — geçmiş yıl kayıtlarında hiç bulunmayan programlar. Herkese açık: yorum yok, yalnız
 * YÖK Atlas ve ÖSYM kayıtlarında önceki yıllarda görünmeyen programlar listelenir.
 * KKTC uyruklu ve meslek lisesi (M.T.O.K.) kontenjanları aynı programın ek satırı olduğu için dışarıda bırakılır.
 */
const EK_SATIR = new Set(['KKTC uyruklulara', 'Meslek lisesi kontenjanı']);

export function YeniProgramlarSayfasi() {
  return (
    <>
      <SiteBasligi />
      <main className="sayfa panel-icerik">
        <YeniProgramlar />
      </main>
    </>
  );
}

function YeniProgramlar() {
  const { veri, hata } = usePanoVerisi();
  const s = useSuzgecler();
  const [hepsi, setHepsi] = useState(false);

  const yeniler = useMemo(() => {
    if (!veri) return { liste: [] as ProgramOzet[], yil: 0 };
    let enSon = 0;
    veri.yillar.forEach((l) => l.forEach((v) => (enSon = Math.max(enSon, v.yil))));
    const liste = veri.programlar.filter((p) => {
      if (programEkleri(p.ad).some((e) => EK_SATIR.has(e))) return false;
      const y = veri.yillar.get(p.id) ?? [];
      return !y.some((v) => v.yil < enSon);
    });
    return { liste, yil: enSon };
  }, [veri]);

  const sonuc = useMemo(() => {
    const f = suz(yeniler.liste, { pt: s.pt, tur: s.tur, il: s.il });
    const bolumler = new Map<string, number>();
    f.forEach((p) => bolumler.set(p.bolum, (bolumler.get(p.bolum) ?? 0) + 1));
    return {
      f: [...f].sort((a, b) => b.kontenjan - a.kontenjan || a.universiteAd.localeCompare(b.universiteAd, 'tr')),
      okul: new Set(f.map((p) => p.universiteId)).size,
      kontenjan: f.reduce((a, p) => a + p.kontenjan, 0),
      bolumler: [...bolumler].sort((a, b) => b[1] - a[1]).slice(0, 8),
    };
  }, [yeniler, s.pt, s.tur, s.il]);

  if (hata) return <SayfaHatasi />;
  const gorunen = hepsi ? sonuc.f : sonuc.f.slice(0, 30);

  return (
    <>
      <PanoBasligi
        baslik={t('Yeni açılan programlar')}
        aciklama={t('Önceki yılların kayıtlarında bulunmayan programlar. Bir program başka bir nedenle de kayıtlarda eksik olabilir; bu liste kesin bir “yeni açıldı” bilgisi değildir.')}
      />
      <div className="filtreler">
        <PuanTuruSecici deger={s.pt} degistir={(v) => s.ayarla({ pt: v })} />
        <TurSecici deger={s.tur} degistir={(v) => s.ayarla({ tur: v })} />
        <IlSecici deger={s.il} degistir={(v) => s.ayarla({ il: v })} programlar={veri?.programlar ?? []} />
      </div>
      {!veri ? (
        <PanoIskeleti />
      ) : (
        <>
          <section className="kutucuklar dort" aria-label={t('Özet')}>
            <Kutucuk ikon="kitap" deger={sayi(sonuc.f.length)} etiket={t('yeni program')} not={t('{y} yılında listede, öncesinde yok', { y: yeniler.yil })} />
            <Kutucuk ikon="koltuk" deger={sayi(sonuc.kontenjan)} etiket={t('kişilik yer')} />
            <Kutucuk ikon="okul" deger={sayi(sonuc.okul)} etiket={t('üniversitede')} />
          </section>
          {sonuc.bolumler.length > 0 && (
            <section className="kart" aria-labelledby="yp-bolum">
              <h2 id="yp-bolum">{t('En çok yeni program açılan bölümler')}</h2>
              <ul className="liste">
                {sonuc.bolumler.map(([ad, n]) => (
                  <li key={ad}>
                    <Link to={`/ara?q=${encodeURIComponent(ad)}`}>
                      <span>
                        <b>{isim(ad)}</b>
                      </span>
                      <span className="num liste-sayi">{t('{n} program', { n: sayi(n) })}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section className="kart" aria-labelledby="yp-liste">
            <h2 id="yp-liste">{t('Programlar')}</h2>
            <p className="kart-alt">{t('Kontenjanı en büyükten başlayarak.')}</p>
            {sonuc.f.length === 0 ? (
              <p className="liste-bos">{t('Bu süzgeçle program yok.')}</p>
            ) : (
              <div className="tablo-kap">
                <table className="tablo kucuk-tablo gb-tablo">
                  <caption className="gizli">{t('Yeni açılan programlar')}</caption>
                  <thead>
                    <tr>
                      <th scope="col">{t('Program')}</th>
                      <th scope="col" className="sag">{t('Kontenjan')}</th>
                      <th scope="col" className="sag">{t('Taban sıra')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {gorunen.map((p) => (
                      <tr key={p.id}>
                        <th scope="row">
                          <Link to={`/program/${p.id}`}>{isim(p.ad)}</Link>
                          <small className="tur">{p.universiteKisa} · {p.ilAd}</small>
                        </th>
                        <td className="sag num">{sayi(p.kontenjan)}</td>
                        <td className="sag num">{p.tabanSira === null ? '–' : sayi(p.tabanSira)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {!hepsi && sonuc.f.length > 30 && (
              <div className="daha">
                <button type="button" className="btn alt" onClick={() => setHepsi(true)}>
                  {t('Hepsini göster ({n})', { n: sayi(sonuc.f.length) })}
                </button>
              </div>
            )}
          </section>
          <p className="kaynak">{kaynakYazisi('YÖK Atlas')} {t('Önceki yıl kayıtları: ÖSYM kontenjan tabloları ve YÖK Atlas. KKTC uyruklu ve meslek lisesi kontenjan satırları listeye alınmadı.')}</p>
        </>
      )}
    </>
  );
}
