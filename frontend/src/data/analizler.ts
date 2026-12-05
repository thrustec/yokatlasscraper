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

/** Üst menüdeki liste: herkese açıklar üstte, giriş isteyenler en altta (kendi içlerinde sıra korunur). */
export const ANALIZ_MENUSU = (): Analiz[] => [...ANALIZLER.filter((a) => !a.giris), ...ANALIZLER.filter((a) => a.giris)];

/** Küçük kilit simgesi: kapalı = giriş gerekir, açık = giriş yapılmış. Rengi yazıdan gelir (currentColor). */
export const kilitSvg = (acik: boolean) =>
  `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2.5"/><path d="${acik ? 'M8.5 11V7.5a3.5 3.5 0 0 1 6.8-1.2' : 'M8 11V8a4 4 0 0 1 8 0v3'}"/></svg>`;

export const ANALIZLER: Analiz[] = [
  { k: 'city', ad: 'Hangi şehirde okusam?', aciklama: 'Nüfus, kira ve kampüs uzaklığı', yol: '/panel/il', giris: true, ikon: 'globe', renk: 'var(--green)', egim: 1.8 },
  { k: 'trend', ad: '4 yılda taban sıralar', aciklama: 'Yükselen ve düşen programlar', yol: '/taban-siralar', ikon: 'chart', renk: 'var(--coral)', egim: -1.2 },
  { k: 'ucret', ad: 'Vakıf ücretleri ve burslar', aciklama: 'Burslu ve ücretli programlar yan yana', yol: '/karsilastir/burs', ikon: 'coin', renk: '#B4AEF0', egim: 2.6 },
  { k: 'yeni', ad: 'Yeni açılan programlar', aciklama: 'Önceki yıllarda kayıtlarda olmayan programlar', yol: '/yeni-programlar', ikon: 'search', renk: 'var(--coral)', egim: -2.4 },
  { k: 'talep', ad: 'Hangi bölümler boş kalıyor?', aciklama: 'Talep değişimi ve boş kalan kontenjanlar', yol: '/panel/talep', giris: true, ikon: 'chair', renk: 'var(--yellow)', egim: -2 },
  { k: 'istihdam', ad: 'Mezunlar iş buluyor mu?', aciklama: 'İş bulma oranı ve girme zorluğu, bölüm bölüm', yol: '/panel/istihdam', giris: true, ikon: 'bag', renk: 'var(--coral)', egim: 2.2 },
  { k: 'bolumtrend', ad: 'Bölüm trendleri', aciklama: 'Hangi bölümlere girmek zorlaşıyor, hangilerine kolaylaşıyor', yol: '/panel/bolum-trend', giris: true, ikon: 'chart', renk: '#B4AEF0', egim: 1.4 },
  { k: 'karne', ad: 'Üniversite karnesi', aciklama: 'Doluluk, boş kalan program ve taban sıra yönü, okul okul', yol: '/panel/universite-karnesi', giris: true, ikon: 'books', renk: 'var(--yellow)', egim: -1.8 },
  { k: 'firsat', ad: 'Fırsat bulucu', aciklama: 'İlgisi azalıyor olabilecek programlar', yol: '/panel/firsat', giris: true, ikon: 'search', renk: 'var(--green)', egim: 2 },
  { k: 'tr', ad: 'Türkiye geneli', aciklama: 'Kontenjan ve doluluk', yol: '/panel', giris: true, ikon: 'db', renk: 'var(--green)', egim: -1.6 },
];
