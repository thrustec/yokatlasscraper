import type { IkonAdi } from '../../components/Ikon';

export interface Pano {
  /** /panel/<yol>; /ara ile başlayanlar arama sayfasına gider */
  yol: string;
  ad: string;
  aciklama: string;
  ikon: IkonAdi;
  renk: string;
}

/** Girişten sonra açılan analiz panelindeki panolar. Karşılaştırmalar herkese açık /karsilastir altında. */
export const PANOLAR: Pano[] = [
  { yol: 'trend', ad: 'Dört yılın trendi', aciklama: 'Taban sıralar ve kontenjanlar yıllara göre', ikon: 'grafik', renk: 'var(--coral)' },
  { yol: 'talep', ad: 'Talep değişimi', aciklama: 'Yükselen, düşen ve boş kalan programlar', ikon: 'bos', renk: 'var(--yellow)' },
  { yol: 'il', ad: 'İl profili', aciklama: 'Nüfus, gelir, kira ve araştırma bir arada', ikon: 'harita', renk: 'var(--green)' },
];
