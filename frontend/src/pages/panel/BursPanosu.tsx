import { useMemo } from 'react';
import { Link } from 'react-router';
import { SayfaHatasi } from '../../components/Durum';
import { eksenStili, Grafik, temelAyarlar, useRenkler } from '../../components/Grafik';
import { Kutucuk } from '../../components/Kutucuk';
import type { Burs, ProgramOzet } from '../../data/tipler';
import { sayi, t, YEREL } from '../../i18n';
import { bolumSlug } from '../../lib/bolumler';
import { kaynakYazisi } from '../../lib/kaynak';
import { doluSayilar } from '../../lib/sira';
import { IlSecici, ortanca, PanoBasligi, PanoIskeleti, PuanTuruSecici, usePanoVerisi, useSuzgecler } from './ortak';

const BURSLAR: Burs[] = ['Tam burslu', '%50 indirimli', '%25 indirimli', 'Ücretli'];

interface BursOzeti {
  burs: Burs;
  program: number;
  kontenjan: number;
  /** ortanca taban sıra; sırası olan program yoksa null */
  orta: number | null;
}

interface Cift {
  bolum: string;
  universite: string;
  universiteId: number;
  tam: ProgramOzet;
  ucretli: ProgramOzet;
  /** ücretli taban sıra / tam burslu taban sıra */
  kat: number;
}

const katYaz = (k: number) => `${k.toLocaleString(YEREL, { maximumFractionDigits: 1, minimumFractionDigits: 1 })}×`;

/**
 * /karsilastir/burs (herkese açık) — vakıf üniversitelerinde burs türlerinin karşılaştırması (şartname §10.5 ve §32):
 * her burs türünde kaç program ve ne kadar yer var, girmek için hangi sıra gerekiyor;
 * aynı okulda aynı bölümün tam burslu ve ücretli hâlleri arasındaki sıra farkı.
 */
export function BursPanosu() {
  const { veri, hata } = usePanoVerisi();
  const s = useSuzgecler();

  const sonuc = useMemo(() => {
    if (!veri) return null;
    const vakif = veri.programlar.filter((x) => x.tur === 'Vakıf' && x.burs && (!s.pt || x.puanTuru === s.pt) && (!s.il || x.il === s.il));
    const ozet: BursOzeti[] = BURSLAR.map((b) => {
      const l = vakif.filter((x) => x.burs === b);
      const tb = doluSayilar(l.map((x) => x.tabanSira));
      return { burs: b, program: l.length, kontenjan: l.reduce((a, x) => a + x.kontenjan, 0), orta: tb.length ? ortanca(tb) : null };
    });

    // Aynı okul + aynı bölüm + aynı öğretim dili: tam burslu ile ücretli hâli eşleştirilir.
    const gruplar = new Map<string, ProgramOzet[]>();
    for (const x of vakif) {
      if (x.tabanSira === null) continue;
      const k = `${x.universiteId}|${x.bolum}|${x.ogretimDili}|${x.puanTuru}`;
      const g = gruplar.get(k);
      if (g) g.push(x);
      else gruplar.set(k, [x]);
    }
    const ciftler: Cift[] = [];
    gruplar.forEach((l) => {
      const tam = l.filter((x) => x.burs === 'Tam burslu').sort((a, b) => (a.tabanSira ?? 0) - (b.tabanSira ?? 0))[0];
      const ucretli = l.filter((x) => x.burs === 'Ücretli').sort((a, b) => (a.tabanSira ?? 0) - (b.tabanSira ?? 0))[0];
      if (tam?.tabanSira && ucretli?.tabanSira)
        ciftler.push({ bolum: tam.bolum, universite: tam.universiteKisa, universiteId: tam.universiteId, tam, ucretli, kat: ucretli.tabanSira / tam.tabanSira });
    });

    // Bölüm bölüm: tam burslu ve ücretli programların ortanca sırası (en az iki eşleşen okulu olan bölümler).
    const bolumler = new Map<string, Cift[]>();
    ciftler.forEach((c) => bolumler.set(c.bolum, [...(bolumler.get(c.bolum) ?? []), c]));
    const bolumSatirlari = [...bolumler]
      .filter(([, l]) => l.length >= 2)
      .map(([bolum, l]) => ({
        bolum,
        okul: l.length,
        tam: ortanca(l.map((c) => c.tam.tabanSira as number)),
        ucretli: ortanca(l.map((c) => c.ucretli.tabanSira as number)),
        kat: ortanca(l.map((c) => Math.round(c.kat * 100))) / 100,
      }))
      .sort((a, b) => b.okul - a.okul || a.tam - b.tam)
      .slice(0, 15);

    return {
      vakif,
      ozet,
      // Örnek olarak en zor girilen tam burslu programlar ve ücretli hâlleri.
      ciftler: ciftler.sort((a, b) => (a.tam.tabanSira ?? 0) - (b.tam.tabanSira ?? 0)),
      ortaKat: ciftler.length ? ortanca(ciftler.map((c) => Math.round(c.kat * 100))) / 100 : null,
      bolumSatirlari,
    };
  }, [veri, s.pt, s.il]); // eslint-disable-line react-hooks/exhaustive-deps

  if (hata) return <SayfaHatasi />;

  return (
    <>
      <PanoBasligi
        baslik={t('Burs karşılaştırması')}
        aciklama={t('Vakıf üniversitelerinde tam burslu, %50 indirimli, %25 indirimli ve ücretli programlar: kaç tane, kaç kişilik, girmek için hangi sıra?')}
      />

      <div className="filtreler">
        <PuanTuruSecici deger={s.pt} degistir={(v) => s.ayarla({ pt: v })} />
        <IlSecici deger={s.il} degistir={(v) => s.ayarla({ il: v })} programlar={(veri?.programlar ?? []).filter((x) => x.tur === 'Vakıf')} />
      </div>

      {!sonuc ? (
        <PanoIskeleti />
      ) : sonuc.vakif.length === 0 ? (
        <p className="kart liste-bos">{t('Bu süzgeçlerle vakıf programı yok.')}</p>
      ) : (
        <>
          <section className="kutucuklar dort" aria-label={t('Burs türlerine göre')}>
            {sonuc.ozet.map((o) => (
              <Kutucuk
                key={o.burs}
                ikon={o.burs === 'Ücretli' ? 'para' : 'yildiz'}
                deger={sayi(o.program)}
                etiket={t('{b} program', { b: t(o.burs).toLocaleLowerCase(YEREL) })}
                not={t('{k} kişilik yer · ortanca sıra {s}', { k: sayi(o.kontenjan), s: sayi(o.orta) })}
              />
            ))}
          </section>

          <div className="iki-sutun">
            <section className="kart" aria-labelledby="br-sira">
              <h2 id="br-sira">{t('Girmek için gereken sıra')}</h2>
              <p className="kart-alt">{t('Her burs türünde programların ortanca taban sırası. Çubuk kısaldıkça girmek zorlaşır.')}</p>
              <SiraGrafigi ozet={sonuc.ozet} />
            </section>
            <section className="kart" aria-labelledby="br-fark">
              <h2 id="br-fark">{t('Aynı okulda, aynı bölümde')}</h2>
              <p className="kart-alt">{t('Bir okulun aynı bölümünün tam burslu ve ücretli hâlleri yan yana. Listede en zor girilen tam burslu programlar var.')}</p>
              {sonuc.ortaKat === null ? (
                <p className="liste-bos">{t('Hem tam burslu hem ücretli hâli olan bölüm yok.')}</p>
              ) : (
                <>
                  <p className="bos-yer">
                    <b className="num">{katYaz(sonuc.ortaKat)}</b>
                    <span>
                      {t('Ücretli programın taban sırası, aynı okuldaki tam burslu hâlinin ortanca {k} katı ({n} eşleşme).', {
                        k: katYaz(sonuc.ortaKat),
                        n: sayi(sonuc.ciftler.length),
                      })}
                    </span>
                  </p>
                  <ul className="liste">
                    {sonuc.ciftler.slice(0, 6).map((c) => (
                      <li key={c.tam.id}>
                        <Link to={`/program/${c.tam.id}`}>
                          <span>
                            <b>{t(c.bolum)}</b>
                            <small>
                              {c.universite} · {t('tam burslu {a}, ücretli {b}', { a: sayi(c.tam.tabanSira), b: sayi(c.ucretli.tabanSira) })}
                            </small>
                          </span>
                          <span className="num liste-sayi">{katYaz(c.kat)}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </section>
          </div>

          {sonuc.bolumSatirlari.length > 0 && (
            <section className="kart" aria-labelledby="br-bolum">
              <h2 id="br-bolum">{t('Bölüm bölüm tam burslu ve ücretli')}</h2>
              <p className="kart-alt">{t('Hem tam burslu hem ücretli hâli olan okulların ortanca taban sıraları. En çok okulda olan bölümler.')}</p>
              <div className="tablo-kap">
                <table className="tablo kucuk-tablo">
                  <thead>
                    <tr>
                      <th scope="col">{t('Bölüm')}</th>
                      <th scope="col" className="sag">
                        {t('Okul')}
                      </th>
                      <th scope="col" className="sag">
                        {t('Tam burslu')}
                      </th>
                      <th scope="col" className="sag">
                        {t('Ücretli')}
                      </th>
                      <th scope="col" className="sag">
                        {t('Fark')}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {sonuc.bolumSatirlari.map((b) => (
                      <tr key={b.bolum}>
                        <td data-etiket={t('Bölüm')}>
                          <Link className="satir-baslik" to={`/bolum/${bolumSlug(b.bolum)}`}>
                            {t(b.bolum)}
                          </Link>
                        </td>
                        <td data-etiket={t('Okul')} className="sag num">
                          {sayi(b.okul)}
                        </td>
                        <td data-etiket={t('Tam burslu')} className="sag num guclu">
                          {sayi(b.tam)}
                        </td>
                        <td data-etiket={t('Ücretli')} className="sag num">
                          {sayi(b.ucretli)}
                        </td>
                        <td data-etiket={t('Fark')} className="sag num">
                          {katYaz(b.kat)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
          <p className="kaynak">{kaynakYazisi('YÖK Atlas')}</p>
        </>
      )}
    </>
  );
}

function SiraGrafigi({ ozet }: { ozet: BursOzeti[] }) {
  const r = useRenkler();
  const ayarlar = useMemo(
    () => ({
      ...temelAyarlar(r),
      tooltip: { ...(temelAyarlar(r).tooltip as object), valueFormatter: (v: number) => sayi(v) },
      grid: { left: 8, right: 70, top: 8, bottom: 8, containLabel: true },
      xAxis: { type: 'value', ...eksenStili(r), axisLabel: { show: false } },
      yAxis: { type: 'category', inverse: true, data: ozet.map((o) => t(o.burs)), ...eksenStili(r), splitLine: { show: false } },
      series: [
        {
          name: t('Ortanca taban sıra'),
          type: 'bar',
          barMaxWidth: 30,
          data: ozet.map((o, i) => ({ value: o.orta, itemStyle: { color: i === 0 ? r.blue : r.r2, borderRadius: [0, 4, 4, 0] } })),
          label: { show: true, position: 'right', color: r.ink, fontWeight: 700, formatter: (o: { value: number }) => sayi(o.value) },
        },
      ],
    }),
    [ozet, r],
  );
  return <Grafik ayarlar={ayarlar} yukseklik={260} etiket={ozet.map((o) => `${t(o.burs)}: ${sayi(o.orta)}`).join(', ')} />;
}
