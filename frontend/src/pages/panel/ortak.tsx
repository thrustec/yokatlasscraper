/* Analiz panelindeki panoların ortak parçaları: veri yükleme, süzgeçler, başlık. */
import { useEffect, useMemo, type ReactNode } from 'react';
import { useSearchParams } from 'react-router';
import { programlariGetir, tumYillariGetir } from '../../api/katalog';
import { PT_ADI, PUAN_TURLERI } from '../../data/sabitler';
import type { ProgramOzet, PuanTuru, UniTuru, YilVerisi } from '../../data/tipler';
import { useVeri } from '../../data/useVeri';
import { t } from '../../i18n';

export interface PanoVerisi {
  programlar: ProgramOzet[];
  yillar: Map<number, YilVerisi[]>;
}

/** Program listesi ve dört yıllık veri birlikte. */
export function usePanoVerisi() {
  return useVeri<PanoVerisi>(async () => {
    const [programlar, yillar] = await Promise.all([programlariGetir(), tumYillariGetir()]);
    return { programlar, yillar };
  }, []);
}

export function ortanca(l: number[]): number {
  if (!l.length) return 0;
  const s = [...l].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2);
}

export const yuzde = (x: number) => `${Math.round(x * 100)}%`;
export const isaretliYuzde = (x: number) => `${x > 0 ? '+' : ''}${Math.round(x * 100)}%`;

/** Sayfa başlığı (sekme adı) ve pano başlığı. */
export function PanoBasligi({ baslik, aciklama, children }: { baslik: string; aciklama: string; children?: ReactNode }) {
  useEffect(() => {
    document.title = `${baslik} · ÜniRota`;
    return () => {
      document.title = 'ÜniRota';
    };
  }, [baslik]);
  return (
    <div className="pano-bas">
      <div>
        <h1 id="pano-baslik">{baslik}</h1>
        <p>{aciklama}</p>
      </div>
      {children}
    </div>
  );
}

/** Süzgeç değerleri adres çubuğunda tutulur; sayfa paylaşılınca aynı görünüm açılır. */
export function useSuzgecler() {
  const [p, setP] = useSearchParams();
  const ayarla = (degisen: Record<string, string>) => {
    const yeni = new URLSearchParams(p);
    Object.entries(degisen).forEach(([k, v]) => (v ? yeni.set(k, v) : yeni.delete(k)));
    setP(yeni, { replace: true });
  };
  return {
    pt: (p.get('pt') ?? '') as PuanTuru | '',
    tur: (p.get('tur') ?? '') as UniTuru | '',
    il: Number(p.get('il')) || 0,
    bolum: p.get('b') ?? '',
    params: p,
    ayarla,
    degistir: (yeni: URLSearchParams) => setP(yeni, { replace: true }),
  };
}

export function suz(ps: ProgramOzet[], s: { pt?: string; tur?: string; il?: number; bolum?: string }) {
  return ps.filter(
    (x) => (!s.pt || x.puanTuru === s.pt) && (!s.tur || x.tur === s.tur) && (!s.il || x.il === s.il) && (!s.bolum || x.ad === s.bolum),
  );
}

export function PuanTuruSecici({ deger, degistir }: { deger: string; degistir: (v: string) => void }) {
  return (
    <div className="f">
      <span className="lb" id="pt-ad">
        {t('Puan türü')}
      </span>
      <div className="seg-kucuk" role="group" aria-labelledby="pt-ad">
        <button type="button" aria-pressed={!deger} onClick={() => degistir('')}>
          {t('Hepsi')}
        </button>
        {PUAN_TURLERI.map((x) => (
          <button key={x} type="button" aria-pressed={deger === x} onClick={() => degistir(x)}>
            {t(PT_ADI[x])}
          </button>
        ))}
      </div>
    </div>
  );
}

export function TurSecici({ deger, degistir }: { deger: string; degistir: (v: string) => void }) {
  return (
    <div className="f">
      <span className="lb" id="tur-ad">
        {t('Üniversite')}
      </span>
      <div className="seg-kucuk" role="group" aria-labelledby="tur-ad">
        {(['', 'Devlet', 'Vakıf'] as const).map((x) => (
          <button key={x || 'hepsi'} type="button" aria-pressed={deger === x} onClick={() => degistir(x)}>
            {x ? t(x) : t('Hepsi')}
          </button>
        ))}
      </div>
    </div>
  );
}

export function IlSecici({
  deger,
  degistir,
  programlar,
  hepsi = true,
}: {
  deger: number;
  degistir: (v: string) => void;
  programlar: ProgramOzet[];
  hepsi?: boolean;
}) {
  const iller = useMemo(() => {
    const m = new Map<number, string>();
    programlar.forEach((x) => m.set(x.il, x.ilAd));
    return [...m].sort((a, b) => a[1].localeCompare(b[1], 'tr'));
  }, [programlar]);
  return (
    <div className="f">
      <label htmlFor="p-il">{t('Şehir')}</label>
      <div className="selw">
        <select id="p-il" className="inp" value={deger || ''} onChange={(e) => degistir(e.target.value)}>
          {hepsi && <option value="">{t('Tüm şehirler')}</option>}
          {iller.map(([plaka, ad]) => (
            <option key={plaka} value={plaka}>
              {ad}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

/** Panolarda veri yüklenirken gösterilen iskelet. */
export function PanoIskeleti() {
  return (
    <div className="pano-iskelet" aria-busy="true" aria-label={t('Yükleniyor')}>
      <div className="iskelet" style={{ height: 96 }} />
      <div className="iskelet" style={{ height: 300 }} />
    </div>
  );
}
