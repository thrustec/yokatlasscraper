/*
 * Program sayfasındaki küçük şehir haritası. Düğmeye basılınca yüklenir (React.lazy): harita motoru ve three.js
 * sayfa açılırken indirilmez. Harita doğrudan o şehre yaklaşır, şehirdeki üniversiteler iğneyle görünür.
 */
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { ilProfilleriGetir, programlariGetir, tumYillariGetir, universiteleriGetir } from '../api/katalog';
import { ILM, NAME, UNIS, km, gercekVeriyiYerlestir } from '../data/ornek/uret.js';
import { t } from '../i18n';
import { Harita3B } from './Harita3B';

export default function SehirHaritasi({ plaka }: { plaka: number }) {
  const git = useNavigate();
  const [hazir, setHazir] = useState(false);
  const [hata, setHata] = useState(false);

  useEffect(() => {
    let iptal = false;
    // Harita motoru üniversite konumlarını ortak dizilerden okur; sayfa doğrudan açıldıysa bu diziler henüz dolu değildir.
    Promise.all([programlariGetir(), universiteleriGetir(), tumYillariGetir(), ilProfilleriGetir().catch(() => [])])
      .then(([ps, us, yillar, iller]) => {
        if (iptal) return;
        gercekVeriyiYerlestir(ps, us, yillar, iller);
        setHazir(true);
      })
      .catch(() => !iptal && setHata(true));
    return () => {
      iptal = true;
    };
  }, []);

  const veri = useMemo(() => ({ vals: { [plaka]: 1 }, top: 1, lab: () => '' }), [plaka]);
  const odak = useMemo(() => {
    if (!hazir) return undefined;
    const c = ILM[plaka] as [number, number];
    const pins = UNIS.filter((u) => u.p === plaka).map((u) => ({
      id: u.id,
      lat: u.lat,
      lon: u.lon,
      name: u.name,
      short: u.short,
      v: u.v,
      km: u.yaklasik ? null : km(c, [u.lat, u.lon]),
      n: 0,
    }));
    return { p: plaka, name: NAME[plaka] as string, center: c, r: 5, pins };
  }, [hazir, plaka]);

  if (hata) return <p className="liste-bos">{t('Harita şu an yüklenemedi.')}</p>;
  if (!odak) return <div className="iskelet" style={{ height: 320 }} />;
  return (
    <Harita3B
      veri={veri}
      odak={odak}
      etiket={t('{il} haritası', { il: odak.name })}
      tip={() => ''}
      onUni={(id) => {
        const rid = (UNIS[id] as { rid?: number } | undefined)?.rid;
        if (rid) git(`/universite/${rid}`);
      }}
    />
  );
}
