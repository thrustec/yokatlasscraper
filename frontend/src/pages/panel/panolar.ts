import type { IkonAdi } from '../../components/Ikon';

export interface Pano {
  /** /panel/<yol>; /ara ile başlayanlar arama sayfasına gider */
  yol: string;
  ad: string;
  aciklama: string;
  ikon: IkonAdi;
  renk: string;
}

/** Girişten sonra açılan analiz panelindeki panolar. Karşılaştırmalar (/karsilastir) ve dört yılın taban sıraları (/taban-siralar) herkese açık. */
export const PANOLAR: Pano[] = [
  { yol: 'talep', ad: 'Talep değişimi', aciklama: 'Yükselen, düşen ve boş kalan programlar', ikon: 'bos', renk: 'var(--yellow)' },
  { yol: 'bolum-trend', ad: 'Bölüm trendleri', aciklama: 'Hangi bölümlere girmek zorlaşıyor, hangilerine kolaylaşıyor', ikon: 'grafik', renk: 'var(--blue)' },
  { yol: 'universite-karnesi', ad: 'Üniversite karnesi', aciklama: 'Doluluk, boş kalan program ve taban sıra yönü, okul okul', ikon: 'okul', renk: 'var(--yellow-2)' },
  { yol: 'firsat', ad: 'Fırsat bulucu', aciklama: 'İlgisi azalıyor olabilecek programlar: taban sırası büyüyen, kontenjanı dolmayan', ikon: 'yildiz', renk: 'var(--green)' },
  { yol: 'istihdam', ad: 'Mezunlar iş buluyor mu?', aciklama: 'İş bulma oranı ve girme zorluğu, bölüm bölüm', ikon: 'kisiler', renk: 'var(--coral)' },
  { yol: 'il', ad: 'İl profili', aciklama: 'Nüfus, gelir, kira ve araştırma bir arada', ikon: 'harita', renk: 'var(--green)' },
];
