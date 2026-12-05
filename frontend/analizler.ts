/**
 * Sitenin analizleri: ana sayfadaki kartpostallar ve üst menüdeki "Analizler" açılır listesi aynı listeden.
 * giris: true olanlar bizim yorumumuz, giriş ister (kural: ham veri açık, yorum girişli).
 */
export interface Analiz {
  k: string;
  ad: string;
  aciklama: string;
  yol: string;
  giris?: boolean;
  /** Kartpostaldaki pul: simge, renk, eğim (derece) */
  ikon: string;
  renk: string;
  egim: number;
}

export const ANALIZLER: Analiz[] = [
  { k: 'unis', ad: 'En iyi üniversiteler', aciklama: 'Taban sırası, doluluk ve yayın', yol: '/universiteler', ikon: 'trophy', renk: 'var(--yellow)', egim: -2.5 },
  { k: 'city', ad: 'Hangi şehirde okusam?', aciklama: 'Nüfus, kira ve kampüs uzaklığı', yol: '/panel/il', giris: true, ikon: 'globe', renk: 'var(--green)', egim: 1.8 },
  { k: 'trend', ad: '4 yılda taban sıralar', aciklama: 'Yükselen ve düşen programlar', yol: '/taban-siralar', ikon: 'chart', renk: 'var(--coral)', egim: -1.2 },
  { k: 'ucret', ad: 'Vakıf ücretleri ve burslar', aciklama: 'Burslu ve ücretli programlar yan yana', yol: '/karsilastir/burs', ikon: 'coin', renk: '#B4AEF0', egim: 2.6 },
  { k: 'prog', ad: 'Program ara', aciklama: 'Taban sıra, kontenjan, yerleşen', yol: '/ara', ikon: 'search', renk: '#B4AEF0', egim: 1.4 },
  { k: 'talep', ad: 'Hangi bölümler boş kalıyor?', aciklama: 'Talep değişimi ve boş kalan kontenjanlar', yol: '/panel/talep', giris: true, ikon: 'chair', renk: 'var(--yellow)', egim: -2 },
  { k: 'istihdam', ad: 'Mezunlar iş buluyor mu?', aciklama: 'İş bulma oranı ve girme zorluğu, bölüm bölüm', yol: '/panel/istihdam', giris: true, ikon: 'bag', renk: 'var(--coral)', egim: 2.2 },
  { k: 'tr', ad: 'Türkiye geneli', aciklama: 'Kontenjan ve doluluk', yol: '/panel', giris: true, ikon: 'db', renk: 'var(--green)', egim: -1.6 },
];
