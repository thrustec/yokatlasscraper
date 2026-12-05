import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { programlariGetir, tumYillariGetir } from '../api/katalog';
import type { ProgramDetay } from '../data/tipler';
import { useVeri } from '../data/useVeri';
import { sayi, t, isim } from '../i18n';
import { bolumGrubu } from '../lib/bolumler';
import { benzerlikPuani, icgoruler, type Cumle } from '../lib/icgoruler';

const yaz = (c: Cumle) => t(c.s, c.p);

/** Programın dört yılından kural tabanlı iç görüler (girişli). Yapay zekâ yok; hazır cümleler, "olabilir" diliyle. */
export function IcgoruKarti({ p }: { p: ProgramDetay }) {
  const liste = useMemo(() => icgoruler(p.yillar), [p.yillar]);
  if (!liste.length) return null;
  return (
    <section className="kart" aria-labelledby="icg-baslik">
      <h2 id="icg-baslik">{t('Bu programın geçmişi ne söylüyor?')}</h2>
      <p className="kart-alt">{t('Yalnız bu programın yıllık sayılarından, kurallarla üretilen yorumlar. Kesin neden söylemez.')}</p>
      <ul className="yorum-liste icg-liste">
        {liste.map((g) => (
          <li key={g.anahtar} className={g.ton === 'dikkat' ? 'dikkat' : g.ton === 'iyi' ? 'iyi' : ''}>
            <h3>{t(g.baslik)}</h3>
            {g.cumleler.map((c, i) => (
              <p key={i}>{yaz(c)}</p>
            ))}
            <small className="icg-dayanak">{yaz(g.dayanak)}</small>
          </li>
        ))}
      </ul>
    </section>
  );
}

type Suzgec = 'hepsi' | 'sehir' | 'bolum';

/** Aynı puan türünde, taban sırası yakın programlar (girişli). */
export function BenzerProgramlar({ p }: { p: ProgramDetay }) {
  const [suzgec, setSuzgec] = useState<Suzgec>('hepsi');
  const v = useVeri(async () => {
    const [ps, yillar] = await Promise.all([programlariGetir(), tumYillariGetir()]);
    return { ps, yillar };
  }, [p.id]);

  const adaylar = useMemo(() => {
    if (!v.veri || !p.tabanSira) return [];
    const grup = bolumGrubu(p.bolum);
    const ham = p.tabanSira;
    return v.veri.ps
      .filter((x) => x.id !== p.id && x.puanTuru === p.puanTuru && x.tabanSira && Math.abs(Math.log(x.tabanSira / ham)) <= Math.log(1.3))
      .map((x) => ({ x, skor: benzerlikPuani(ham, x.tabanSira as number, bolumGrubu(x.bolum) === grup) }))
      .sort((a, b) => a.skor - b.skor);
  }, [v.veri, p]);

  const gorunen = adaylar
    .filter(({ x }) => (suzgec === 'sehir' ? x.il !== p.il : suzgec === 'bolum' ? x.bolum === p.bolum : true))
    .slice(0, 8);

  if (!p.tabanSira) return null;
  return (
    <section className="kart" aria-labelledby="bnz-baslik">
      <div className="kart-bas">
        <h2 id="bnz-baslik">{t('Benzer programlar')}</h2>
        <div className="seg-kucuk" role="group" aria-label={t('Benzer programları süz')}>
          {(
            [
              ['hepsi', 'Hepsi'],
              ['sehir', 'Başka şehirde'],
              ['bolum', 'Aynı bölümde'],
            ] as [Suzgec, string][]
          ).map(([k, ad]) => (
            <button key={k} type="button" aria-pressed={suzgec === k} onClick={() => setSuzgec(k)}>
              {t(ad)}
            </button>
          ))}
        </div>
      </div>
      <p className="kart-alt">{t('Aynı puan türünde, taban sırası bu programa yakın (yaklaşık ±%30) programlar.')}</p>
      {!v.veri ? (
        <div className="iskelet" style={{ height: 160 }} />
      ) : gorunen.length === 0 ? (
        <p className="liste-bos">{t('Bu süzgeçle benzer program bulunamadı.')}</p>
      ) : (
        <ul className="liste">
          {gorunen.map(({ x }) => {
            const fark = ((x.tabanSira as number) - (p.tabanSira as number)) / (p.tabanSira as number);
            const yuzde = Math.round(Math.abs(fark) * 100);
            return (
              <li key={x.id}>
                <Link to={`/program/${x.id}`}>
                  <span>
                    <b>{isim(x.ad)}</b>
                    <small>
                      {x.universiteKisa} · {x.ilAd} · <span className="num">{sayi(x.tabanSira)}</span>
                    </small>
                  </span>
                  <span className={`degisim ${fark > 0 ? 'dusus' : fark < 0 ? 'artis' : 'ayni'}`}>
                    {yuzde === 0 ? t('aynı') : fark > 0 ? t('%{n} daha kolay', { n: yuzde }) : t('%{n} daha zor', { n: yuzde })}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
