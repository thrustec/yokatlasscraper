import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { SayfaHatasi } from '../../components/Durum';
import { DegisimRozeti } from '../../components/DegisimListesi';
import { Kutucuk } from '../../components/Kutucuk';
import type { ProgramOzet } from '../../data/tipler';
import { sayi, t, isim } from '../../i18n';
import { siraOzeti, type SiraSinifi } from '../../lib/icgoruler';
import { kaynakYazisi } from '../../lib/kaynak';
import { dolulukOrani } from '../../lib/sira';
import { IlSecici, PanoBasligi, PanoIskeleti, PuanTuruSecici, suz, TurSecici, usePanoVerisi, useSuzgecler, yuzde } from './ortak';

interface Satir {
  p: ProgramOzet;
  sinif: SiraSinifi;
  oran: number;
  son: number | null;
  bos: number;
  doluluk: number | null;
  /** Kontenjanı bilinen yıllarda boş kalan yıl sayısı / toplam */
  bosYil: number;
  bilinenYil: number;
}

type Grup = 'hepsi' | 'kolay' | 'herYil' | 'bos';
const GRUPLAR: [Grup, string][] = [
  ['hepsi', 'Hepsi'],
  ['kolay', 'Girmesi kolaylaşanlar'],
  ['herYil', 'Birkaç yıldır dolmayanlar'],
  ['bos', 'Bu yıl çok yer boş kalanlar'],
];

/**
 * /panel/firsat (girişli) — ilgisi azalıyor olabilecek programlar: taban sırası büyüyen ya da kontenjanı dolmayan.
 * "Kolay girilir" demeyiz; yalnız geçmiş sayıları gösteririz, nedeni ve gelecek yılı bilmiyoruz.
 */
export function FirsatBulucu() {
  const { veri, hata } = usePanoVerisi();
  const s = useSuzgecler();
  const [grup, setGrup] = useState<Grup>('kolay');
  const [hepsi, setHepsi] = useState(false);

  const satirlar = useMemo(() => {
    if (!veri) return [];
    const out: Satir[] = [];
    for (const p of suz(veri.programlar, { pt: s.pt, tur: s.tur, il: s.il })) {
      if (p.kontenjan < 10) continue; // küçük kontenjanlarda oranlar gürültülü
      const y = veri.yillar.get(p.id) ?? [];
      const o = siraOzeti(y);
      const son = y[y.length - 1];
      const bilinen = y.filter((v) => v.kontenjan);
      const bosYil = bilinen.filter((v) => Math.min(v.yerlesen, v.kontenjan as number) / (v.kontenjan as number) < 0.95).length;
      const kont = son?.kontenjan ?? p.kontenjan;
      out.push({
        p,
        sinif: o.sinif,
        oran: o.oran,
        son: son?.tabanSira ?? p.tabanSira,
        bos: Math.max(0, kont - (son?.yerlesen ?? p.yerlesen)),
        doluluk: dolulukOrani(son) ?? (p.kontenjan ? Math.min(p.yerlesen, p.kontenjan) / p.kontenjan : null),
        bosYil,
        bilinenYil: bilinen.length,
      });
    }
    return out;
  }, [veri, s.pt, s.tur, s.il]);

  const sayim = useMemo(
    () => ({
      hepsi: satirlar.length,
      kolay: satirlar.filter((x) => x.sinif === 'kolaylasiyor').length,
      herYil: satirlar.filter((x) => x.bilinenYil >= 3 && x.bosYil >= 2).length,
      bos: satirlar.filter((x) => x.bos >= 10).length,
    }),
    [satirlar],
  );

  const liste = useMemo(() => {
    const f = satirlar.filter((x) => (grup === 'kolay' ? x.sinif === 'kolaylasiyor' : grup === 'herYil' ? x.bilinenYil >= 3 && x.bosYil >= 2 : grup === 'bos' ? x.bos >= 10 : true));
    return f.sort((a, b) => b.bos - a.bos || b.oran - a.oran);
  }, [satirlar, grup]);
  const gorunen = hepsi ? liste : liste.slice(0, 25);

  if (hata) return <SayfaHatasi />;
  return (
    <>
      <PanoBasligi baslik={t('Fırsat bulucu')} aciklama={t('Taban sırası büyüyen ya da kontenjanı dolmayan programlar. Bu, ilginin azalıyor olabileceğini gösterir; kesin bir şey söylemez.')} />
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
            <Kutucuk ikon="kitap" deger={sayi(sayim.hepsi)} etiket={t('program değerlendirildi')} not={t('kontenjanı 10 ve üstü olanlar')} />
            <Kutucuk ikon="terazi" deger={sayi(sayim.kolay)} etiket={t('programın girmesi kolaylaşıyor')} />
            <Kutucuk ikon="bos" deger={sayi(sayim.herYil)} etiket={t('program birkaç yıldır dolmuyor')} />
            <Kutucuk ikon="koltuk" deger={sayi(sayim.bos)} etiket={t('programda bu yıl 10+ yer boş')} />
          </section>
          <section className="kart" aria-labelledby="fb-liste">
            <h2 id="fb-liste">{t('Programlar')}</h2>
            <p className="kart-alt">{t('Boş kalan yeri en çok olandan başlayarak. Taban sıra büyüdükçe girmek kolaylaşır.')}</p>
            <div className="seg-kucuk" role="group" aria-label={t('Grup')}>
              {GRUPLAR.map(([k, ad]) => (
                <button key={k} type="button" aria-pressed={grup === k} onClick={() => { setGrup(k); setHepsi(false); }}>
                  {t(ad)} <span className="num">{sayi(sayim[k])}</span>
                </button>
              ))}
            </div>
            {liste.length === 0 ? (
              <p className="liste-bos">{t('Bu süzgeçle program yok.')}</p>
            ) : (
              <div className="tablo-kap">
                <table className="tablo kucuk-tablo gb-tablo">
                  <caption className="gizli">{t('Fırsat bulucu')}</caption>
                  <thead>
                    <tr>
                      <th scope="col">{t('Program')}</th>
                      <th scope="col" className="sag">{t('Taban sıra')}</th>
                      <th scope="col" className="sag">{t('4 yıllık değişim')}</th>
                      <th scope="col" className="sag">{t('Doluluk')}</th>
                      <th scope="col" className="sag">{t('Boş yer')}</th>
                      <th scope="col" className="sag">{t('Dolmayan yıl')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {gorunen.map((x) => (
                      <tr key={x.p.id}>
                        <th scope="row">
                          <Link to={`/program/${x.p.id}`}>{isim(x.p.ad)}</Link>
                          <small className="tur">{x.p.universiteKisa} · {x.p.ilAd}</small>
                        </th>
                        <td className="sag num">{sayi(x.son)}</td>
                        <td className="sag">{x.sinif === 'yetersiz' ? '–' : <DegisimRozeti oran={x.oran} kucuk />}</td>
                        <td className="sag num">{x.doluluk === null ? '–' : yuzde(x.doluluk)}</td>
                        <td className="sag num">{sayi(x.bos)}</td>
                        <td className="sag num">{x.bilinenYil ? `${x.bosYil}/${x.bilinenYil}` : '–'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {!hepsi && liste.length > 25 && (
              <div className="daha">
                <button type="button" className="btn alt" onClick={() => setHepsi(true)}>
                  {t('Hepsini göster ({n})', { n: sayi(liste.length) })}
                </button>
              </div>
            )}
          </section>
          <p className="kaynak">
            {kaynakYazisi('YÖK Atlas')} {t('Boş yer ve taban sıra geçmişte oldu; gelecek yıl aynı olacağının garantisi yoktur. Kontenjanı 10’dan küçük programlar dışarıda bırakıldı.')}
          </p>
        </>
      )}
    </>
  );
}
