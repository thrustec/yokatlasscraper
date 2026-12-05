/** Sayfaların kullandığı veri tipleri. Örnek veri de gerçek API de bu biçime çevrilir. */
export type PuanTuru = 'SAY' | 'EA' | 'SÖZ' | 'DİL' | 'TYT';
export type UniTuru = 'Devlet' | 'Vakıf';
/** YÖK Atlas'taki öğretim dili: 'Türkçe', 'İngilizce', 'Almanca', 'Fransızca', 'Arapça' ... (liste veriden gelir). */
export type OgretimDili = string;
/** Vakıf programlarında burs durumu; devlet programlarında null. */
export type Burs = 'Tam burslu' | '%50 indirimli' | '%25 indirimli' | 'Ücretli';

export interface ProgramOzet {
  id: number;
  /** YÖK Atlas'taki program adı (ör. "Bilgisayar Mühendisliği (İngilizce) (Burslu)") */
  ad: string;
  /** Bölüm adı, eksiz (ör. "Bilgisayar Mühendisliği"). Bölüm sayfaları buna göre gruplar. */
  bolum: string;
  universiteId: number;
  universiteAd: string;
  universiteKisa: string;
  il: number;
  ilAd: string;
  tur: UniTuru;
  puanTuru: PuanTuru;
  /** Bu yılın taban başarı sırası (küçük = girmesi zor). Kimse yerleşmediyse ya da sıralama yoksa null. */
  tabanSira: number | null;
  /** Bu yılın taban puanı; kimse yerleşmediyse null */
  tabanPuan: number | null;
  kontenjan: number;
  /** Bu yıl yerleşen öğrenci */
  yerlesen: number;
  ogretimDili: OgretimDili;
  burs: Burs | null;
  /** Yıllık ücret (TL). Devlette ve tam burslu programlarda null. */
  ucret: number | null;
}

export interface YilVerisi {
  yil: number;
  /** O yılın taban başarı sırası; o yıl sıralama yoksa null */
  tabanSira: number | null;
  /** O yılın taban puanı; yoksa null */
  tabanPuan: number | null;
  /** Kontenjan. YÖK Atlas geçmiş yılların kontenjanını vermiyor; bilinmiyorsa null */
  kontenjan: number | null;
  yerlesen: number;
}

export interface ProgramDetay extends ProgramOzet {
  /** Eskiden yeniye, son dört yıl */
  yillar: YilVerisi[];
  /** Aynı adlı program başka üniversitelerde (taban sırasına göre) */
  digerleri: ProgramOzet[];
}

export interface UniversiteOzet {
  id: number;
  ad: string;
  kisa: string;
  il: number;
  ilAd: string;
  tur: UniTuru;
  lat: number;
  lon: number;
}

export interface UniversiteDetay extends UniversiteOzet {
  programSayisi: number;
  kontenjan: number;
  /** Yaklaşık öğrenci sayısı */
  ogrenci: number;
  /** Bir yıldaki bilimsel yayın sayısı (OpenAlex) */
  yayin: number;
  /** Kampüsün il merkezine uzaklığı (km) */
  merkezeKm: number;
  programlar: ProgramOzet[];
}

export interface IlOzet {
  plaka: number;
  ad: string;
  universiteSayisi: number;
  programSayisi: number;
}

/** İl profili: dış veri (TÜİK, SEGE, TCMB EVDS, OpenAlex) ve ilin üniversite özeti. Analiz panelinde. */
export interface IlProfili {
  plaka: number;
  ad: string;
  /** Toplam nüfus (TÜİK ADNKS) */
  nufus: number;
  /** 18–24 yaş nüfusu (TÜİK 15–19 ve 20–24 gruplarından yaklaşık) */
  genc: number;
  /** Kişi başı il GSYH, TL (TÜİK) */
  gsyhKisi: number;
  /** SEGE-2022 sırası (1 = en gelişmiş) */
  segeSira: number;
  /** Yeni kiracı kira endeksinde yıllık değişim, % (TCMB EVDS, bölge düzeyi) */
  kiraArtis: number;
  universiteSayisi: number;
  programSayisi: number;
  kontenjan: number;
  /** Bir yıldaki yayın (OpenAlex, ildeki üniversitelerin toplamı) */
  yayin: number;
  /** Dış veri tablosu okunamadıysa true: nüfus, gelir, kira ve yayın örnek */
  ornek?: boolean;
}

/** Bir bölümün mezunlarının iş durumu (TÜİK, Yükseköğretim Mezunları İşgücü İstatistikleri). */
export interface BolumIstihdam {
  /** Eskiden yeniye: mezunların istihdam oranı, % */
  yillar: { yil: number; oran: number }[];
  /** Mezuniyetten sonra ilk işe girme süresi, ortalama ay (yoksa null) */
  ilkIsAy: number | null;
}
