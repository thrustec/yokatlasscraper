/*
 * Bölümler: gruplar (ana sayfadaki resimli düğmelerle aynı), bölüm adı ve adres (slug) kuralları.
 * Ana sayfa (homeLegacy.js), /bolumler ve /bolum/:slug sayfaları aynı kuralları buradan alır.
 *
 * Gruplar bölüm ADINA bakan kurallarla bulunur; böylece gerçek veride yeni bir bölüm gelse de
 * çoğu kendiliğinden doğru gruba düşer, hiçbirine uymayan "Diğer" grubunda görünür.
 */
import type { ProgramOzet, PuanTuru } from '../data/tipler';
import { sade } from './metin';
import { doluSayilar } from './sira';

/** Grupların 48x48 çizgi resimleri (ana sayfadakiyle aynı). */
export const BOLUM_SVG: Record<string, string> = {
  tip: '<path d="M14 6v12a10 10 0 0 0 20 0V6"/><path d="M11 6h6M31 6h6"/><path d="M24 28v5a8 8 0 0 0 16 0v-5"/><circle cx="40" cy="25" r="3.5"/>',
  dis: '<path d="M16 8c-6 0-9 5-8 11 1 5 3 8 4 13s2 9 5 9 3-6 4-10c.5-2 1.5-3 3-3s2.5 1 3 3c1 4 1 10 4 10s4-4 5-9 3-8 4-13c1-6-2-11-8-11-4 0-5 2-8 2s-4-2-8-2z"/>',
  bil: '<rect x="9" y="9" width="30" height="21" rx="3"/><path d="M4 36h40l-3 4H7z"/><path d="M20 16l-4 3.5 4 3.5M28 16l4 3.5-4 3.5"/>',
  muh: '<circle cx="24" cy="24" r="6"/><path d="M24 6v6M24 36v6M6 24h6M36 24h6M11.3 11.3l4.2 4.2M32.5 32.5l4.2 4.2M11.3 36.7l4.2-4.2M32.5 15.5l4.2-4.2"/><circle cx="24" cy="24" r="12"/>',
  huk: '<path d="M24 7v32M14 39h20M9 13h30"/><path d="M9 13l-5 11h10zM39 13l-5 11h10z"/><circle cx="24" cy="7" r="2"/>',
  psi: '<path d="M28 42v-6h4.5a3 3 0 0 0 3-3v-5l3.5-1-3.5-6.5C35.5 12 30 7 22.5 7S9 13 9 21c0 5 2 9 5 11.5V42"/><path d="M22 18.5c-2-2.2-5.5-.4-4.5 2.6L22 25.5l4.5-4.4c1-3-2.5-4.8-4.5-2.6z"/>',
  ogr: '<rect x="6" y="8" width="36" height="24" rx="2"/><path d="M15 40l5-8M33 40l-5-8M12 16h12M12 22h18"/>',
  isl: '<path d="M7 40h34"/><rect x="11" y="26" width="6" height="10" rx="1.5"/><rect x="21" y="19" width="6" height="17" rx="1.5"/><rect x="31" y="11" width="6" height="25" rx="1.5"/><path d="M10 18l9-8 6 4 9-7"/>',
  sag: '<path d="M24 40S7 30 7 18a8.5 8.5 0 0 1 17-3.5A8.5 8.5 0 0 1 41 18c0 12-17 22-17 22z"/><path d="M12 23h7l3-5 4 9 3-4h7"/>',
  ilt: '<rect x="18" y="6" width="12" height="20" rx="6"/><path d="M12 22a12 12 0 0 0 24 0M24 34v7M17 41h14"/>',
  mim: '<path d="M24 9L12 40M24 9l12 31M16 30h16"/><circle cx="24" cy="7" r="2.5"/><path d="M7 41h34"/>',
  dil: '<path d="M5 9h23v15H16l-6 5v-5H5z"/><path d="M32 18h11v15h-4v5l-6-5h-8v-5"/><path d="M11 16h11"/>',
  fen: '<path d="M18 6h12M20 6v13L9 38a3 3 0 0 0 2.6 4.5h24.8A3 3 0 0 0 39 38L28 19V6"/><path d="M13.5 31h21"/><circle cx="21" cy="37" r="1.6"/><circle cx="28" cy="35.5" r="2.2"/>',
  sos: '<circle cx="24" cy="24" r="17"/><path d="M7 24h34M24 7c5.5 5 5.5 29 0 34M24 7c-5.5 5-5.5 29 0 34M10 15h28M10 33h28"/>',
  tar: '<path d="M24 42V22"/><path d="M24 26c-9 0-14-6-14-14 9 0 14 6 14 14z"/><path d="M24 22c0-8 5-14 14-14 0 8-5 14-14 14z"/><path d="M12 42h24"/>',
  san: '<path d="M24 6C13 6 6 14 6 23c0 9 7 15 13 15 3 0 4-2 4-4s-1-3 1-5 5-1 8-1c6 0 10-4 10-9 0-7-8-13-18-13z"/><circle cx="15" cy="21" r="2.5"/><circle cx="21" cy="13.5" r="2.5"/><circle cx="30" cy="13.5" r="2.5"/><circle cx="35.5" cy="20" r="2.5"/>',
  tek: '<path d="M30 7a9 9 0 0 0-8.6 11.7L8 32.1a4 4 0 0 0 5.7 5.7l13.4-13.4A9 9 0 0 0 38.8 16l-5.6 5.6-5.3-1.4-1.4-5.3L32 9.2A9 9 0 0 0 30 7z"/>',
  hiz: '<path d="M8 35h32M6 40h36"/><path d="M10 35a14 14 0 0 1 28 0"/><path d="M24 21v-4M21 17h6"/>',
  dig: '<path d="M24 6l5.2 11.6L42 19l-9.6 8.6L35 40l-11-6.4L13 40l2.6-12.4L6 19l12.8-1.4z"/>',
};

export interface BolumGrubu {
  k: string;
  /** Türkçe ad (t() ile çevrilir) */
  ad: string;
  /** Daire rengi: tema değişkeni */
  c: string;
}

/** Gösterim sırası. İlk 12'si ana sayfadaki resimli düğmeler. */
export const BOLUM_GRUPLARI: BolumGrubu[] = [
  { k: 'tip', ad: 'Tıp', c: '--coral-soft' },
  { k: 'dis', ad: 'Diş Hekimliği', c: '--blue-soft' },
  { k: 'bil', ad: 'Bilgisayar ve Yazılım', c: '--yellow-soft' },
  { k: 'muh', ad: 'Mühendislik', c: '--green-soft' },
  { k: 'huk', ad: 'Hukuk', c: '--blue-soft' },
  { k: 'psi', ad: 'Psikoloji', c: '--coral-soft' },
  { k: 'ogr', ad: 'Öğretmenlik', c: '--green-soft' },
  { k: 'isl', ad: 'İşletme ve Ekonomi', c: '--yellow-soft' },
  { k: 'sag', ad: 'Sağlık', c: '--green-soft' },
  { k: 'ilt', ad: 'İletişim', c: '--yellow-soft' },
  { k: 'mim', ad: 'Mimarlık', c: '--coral-soft' },
  { k: 'dil', ad: 'Diller', c: '--blue-soft' },
  { k: 'fen', ad: 'Fen bilimleri', c: '--blue-soft' },
  { k: 'sos', ad: 'Sosyal bilimler', c: '--yellow-soft' },
  { k: 'tar', ad: 'Tarım ve hayvancılık', c: '--green-soft' },
  { k: 'san', ad: 'Sanat ve tasarım', c: '--coral-soft' },
  { k: 'tek', ad: 'Teknik programlar', c: '--blue-soft' },
  { k: 'hiz', ad: 'Hizmet ve güvenlik', c: '--yellow-soft' },
  { k: 'dig', ad: 'Diğer', c: '--green-soft' },
];
export const GRUP = new Map(BOLUM_GRUPLARI.map((g) => [g.k, g]));

/**
 * Gruplar: bir bölüm uyan BÜTÜN gruplarda görünür (merve, 29 Kasım: "Bilgisayar Mühendisliği hem Mühendislik'te
 * hem Bilgisayar'da olmalı"). İlk uyan kural ana gruptur; kartın resmi ve rengi ondan gelir (sıra önemli:
 * "Matematik Öğretmenliği"nin ana grubu öğretmenlik, "Bilgisayar Mühendisliği"ninki bilgisayar).
 * Kurallar sade() yazımına bakar (küçük harf, şapkasız). Hiçbirine uymayan "Diğer"de kalır.
 */
const KURALLAR: [string, RegExp][] = [
  ['tip', /^tip(\s|\(|$)/],
  ['dis', /^dis hekimligi/],
  ['ogr', /ogretmenligi/],
  ['bil', /bilgisayar|yazilim|yapay zeka|veri bilimi|bilisim|bilgi guvenligi|dijital oyun|programlama|buyuk veri|internet ve ag|siber guvenlik|mobil teknolojileri|mobil guvenlik|veri yonetimi|veri isleme|sanal ve artirilmis/],
  ['psi', /psikoloj|rehberlik/],
  ['muh', /muhendisligi|biyomuhendislik|malzeme bilimi|nanobilim|fotonik|muhendislik ve doga|enerji bilimi|uzay bilimleri/],
  ['huk', /^hukuk|^adalet|mahkeme buro|ceza infaz/],
  [
    'isl',
    /isletme|ekonomi|ekonometri|iktisat|ticaret|maliye|yonetim bilisim|turizm|bankacilik|finans|muhasebe|lojistik|aktuerya|pazarlama|sigortacilik|insan kaynaklari|sermaye piyasasi|otel|havacilik yonetimi|girisimcilik|gayrimenkul|enerji yonetimi|rekreasyon|yonetim bilimleri|teknoloji ve bilgi yonetimi|sanat ve kultur yonetimi|lojisti|turist|buro yonetimi|cagri merkezi|sosyal guvenlik|emlak|posta hizmetleri|kooperatif|perakende|brokerlig|ucus harekat/,
  ],
  [
    'sag',
    /hemsirelik|eczacilik|fizyoterapi|beslenme|ebelik|saglik|sagligi|odyoloji|ergoterapi|dil ve konusma|veteriner|cocuk gelisimi|gerontoloji|paramedik|perfuzyon|ortez|acil yardim|^tibbi (?!ve aromatik)|anestezi|optisyen|ameliyathane|yasli bakimi|eczane|diyaliz|dis protez|patoloji|odyometri|elektronorofizyoloji|hasta bakimi|engelli bakimi|podoloji|otopsi|ugrasi terapisi|nukleer tip|dezenfeksiyon|cocuk koruma|biyomedikal cihaz|laboratuvar hayvanlari/,
  ],
  ['ilt', /radyo|halkla iliskiler|gazetecilik|iletisim|reklam|medya|sinema|fotograf|televizyon|dijital yapimcilik|kurgu, ses|film tasarimi/],
  ['mim', /mimarlik|sehir ve bolge|peyzaj|mimari restorasyon|yapi ressamligi/],
  [
    'dil',
    /dili ve edebiyati|edebiyat|lehceleri|mutercim|tercumanlik|ceviribilim|dilbilim|dili ve kulturu|turkcesi|hindoloji|sinoloji|hititoloji|hungaroloji|sumeroloji/,
  ],
  ['fen', /^matematik|fizik|kimya|biyoloji|genetik|istatistik|astronomi|molekuler|biyoteknoloji|malzeme bilimi|nanobilim|fotonik|uzay bilimleri|enerji bilimi|adli bilimler|doga bilimleri/],
  [
    'sos',
    /tarih|sosyoloji|felsefe|arkeoloji|cografya|sosyal hizmet|siyaset|uluslararasi iliskiler|ilahiyat|islami ilimler|antropoloji|kamu yonetimi|halkbilimi|muzecilik|kultur varliklarini|bilgi ve belge|yerel yonetimler|sosyal bilimler/,
  ],
  [
    'tar',
    /tarla bitkileri|bitki koruma|bahce bitkileri|tohum|toprak bilimi|zootekni|sut teknolojisi|tarim|hayvansal uretim|kanatli|hayvan yetistiriciligi|balikcilik|bitkisel uretim|tutun|yaban hayati|doga koruma|gida teknolojisi|su urunleri|ziraat|aromatik bitkiler|ormancilik|sut ve|besi hayvan|seracilik|sera teknolojileri|aricilik|fidan|kumes|mantarcilik|zeytin|sulama|meyve ve sebze|cim alan|atcilik|bagcilik|findik|sarap|yag endustrisi|et ve urunleri|unlu mamuller|gida kalite/,
  ],
  ['san', /tasarim|grafik|moda|el sanatlari|taki|kuyumculuk|turk sanatlari|cizgi film|animasyon|tiyatro|basim teknolojileri|resim|heykel|seramik|muzik|gorsel sanatlar|dekoratif|basim ve yayim|mobilya ve dekorasyon|halicilik|dokumacilig|tekstillerin korunmasi|eser koruma|sahne isik/],
];

/**
 * Yedek gruplar: çoğu önlisans (TYT) teknik ve hizmet programı. Yalnız yukarıdaki gruplardan hiçbirine
 * uymayan bölümlere bakılır; böylece "Tekstil Tasarımı" ya da "Enerji Yönetimi" gibi lisans bölümleri
 * kendi gruplarında kalır, teknik programlar grubunu kalabalıklaştırmaz.
 */
const YEDEK_KURALLAR: [string, RegExp][] = [
  [
    'tek',
    /^(?!.*muhendisligi).*(elektri|elektronik|makine|insaat|mekatronik|otomotiv|biyomedikal cihaz|harita|kadastro|ucak|hava araci|tekstil|giyim uretim|iklimlendirme|tasitlar|kaynak teknolojisi|insansiz|otomasyon|dogalgaz|enerji|yapi|dijital donusum|imalat|otonom|gemi|su alti|cnc|is makineleri|madencilik|akilli|silah|polimer|karbon|metalurji|kalip|rayli|nukleer teknoloji|cevre|olcum|sondaj|kalite kontrol|kozmetik|ilac uretim|deri teknolojisi|tahribatsiz|patlayici|hidrolik|hidrojen|talasli|geoteknik|doküm|dokum|mermer|yapi taslari|hammadde|optoelektronik|fiber tekne|bicakcilik|boya teknolojisi|acik deniz|laboratuvar teknolojisi|atik yonetimi|cografi bilgi|dijital fabrika|bina|havacilik elektronigi)/,
  ],
  ['hiz', /ascilik|pastacilik|ikram|kabin hizmetleri|ozel guvenlik|itfaiye|afet yonetimi|guzellik|sac bakimi|trafik hizmetleri|kaptanlig|surucul|golge ogretic|ceza infaz/],
];

const GRUP_ONBELLEK = new Map<string, string[]>();
/** Bölümün bütün grupları; ilki ana grup. Hiçbirine uymazsa ['dig']. */
export function bolumGruplari(ad: string): string[] {
  let g = GRUP_ONBELLEK.get(ad);
  if (!g) {
    const s = sade(ad);
    g = KURALLAR.filter(([, re]) => re.test(s)).map(([k]) => k);
    if (!g.length) g = YEDEK_KURALLAR.filter(([, re]) => re.test(s)).map(([k]) => k);
    if (!g.length) g = ['dig'];
    GRUP_ONBELLEK.set(ad, g);
  }
  return g;
}
/** Ana grup (kartın resmi ve rengi). */
export function bolumGrubu(ad: string): string {
  return bolumGruplari(ad)[0];
}

/** Adres parçası: "Yapay Zekâ Mühendisliği" -> "yapay-zeka-muhendisligi". */
export function bolumSlug(ad: string): string {
  return sade(ad)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const EK = /^(burslu|ucretli|%\s?\d+ indirimli|io|ikinci ogretim|uzaktan ogretim|acikogretim|kktc uyruklu|m\.?t\.?o\.?k\.?)$/;
const OGRETIM_DILI = /^(ingilizce|almanca|fransizca|arapca|rusca|ispanyolca|italyanca|japonca|cince)$/;

/**
 * YÖK Atlas'taki program adından bölüm adı: sondaki burs / ücret / İÖ ekleri ve öğretim dili atılır.
 * "Bilgisayar Mühendisliği (İngilizce) (Burslu)" -> "Bilgisayar Mühendisliği".
 * Mütercim-Tercümanlık gibi adlarda parantezdeki dil bölümün kendisidir, kalır.
 * Not: ETL'de bolum_adi kolonu gelirse bu fonksiyona gerek kalmaz (katalog.ts önce onu kullanır).
 */
export function bolumAdiCikar(programAdi: string): string {
  let ad = programAdi.trim();
  for (;;) {
    const m = ad.match(/\s*\(([^()]*)\)\s*$/);
    if (!m) break;
    const ic = sade(m[1]);
    const dilEki = OGRETIM_DILI.test(ic) && !/mutercim|tercumanlik/.test(sade(ad));
    if (!EK.test(ic) && !dilEki) break;
    ad = ad.slice(0, m.index).trim();
  }
  return ad;
}

export interface BolumOzet {
  ad: string;
  slug: string;
  /** ana grup (resim, renk) */
  grup: string;
  /** bölümün göründüğü bütün gruplar; ilki ana grup */
  gruplar: string[];
  programSayisi: number;
  universiteSayisi: number;
  ilSayisi: number;
  kontenjan: number;
  /** Bu yıl boş kalan yer (kontenjan − yerleşen, programlar toplamı) */
  bosYer: number;
  /** En çok kullanılan önce */
  puanTurleri: PuanTuru[];
  /** En küçük taban başarı sırası (girmesi en zor program) */
  enZor: number;
  /** En büyük taban başarı sırası (girmesi en kolay program) */
  enKolay: number;
  devlet: number;
  vakif: number;
}

/** Programlardan bölüm özetleri (bölüm adına göre gruplanır). */
export function bolumOzetleri(ps: ProgramOzet[]): BolumOzet[] {
  const m = new Map<string, ProgramOzet[]>();
  for (const x of ps) {
    const l = m.get(x.bolum);
    if (l) l.push(x);
    else m.set(x.bolum, [x]);
  }
  return [...m].map(([ad, l]) => {
    const pt = new Map<PuanTuru, number>();
    l.forEach((x) => pt.set(x.puanTuru, (pt.get(x.puanTuru) ?? 0) + 1));
    const tabanlar = doluSayilar(l.map((x) => x.tabanSira));
    return {
      ad,
      slug: bolumSlug(ad),
      grup: bolumGrubu(ad),
      gruplar: bolumGruplari(ad),
      programSayisi: l.length,
      universiteSayisi: new Set(l.map((x) => x.universiteId)).size,
      ilSayisi: new Set(l.map((x) => x.il)).size,
      kontenjan: l.reduce((a, x) => a + x.kontenjan, 0),
      bosYer: l.reduce((a, x) => a + Math.max(0, x.kontenjan - x.yerlesen), 0),
      puanTurleri: [...pt].sort((a, b) => b[1] - a[1]).map(([k]) => k),
      enZor: tabanlar.length ? Math.min(...tabanlar) : 0,
      enKolay: tabanlar.length ? Math.max(...tabanlar) : 0,
      devlet: l.filter((x) => x.tur === 'Devlet').length,
      vakif: l.filter((x) => x.tur === 'Vakıf').length,
    };
  });
}

/** Taban sıraları için ortak logaritmik eksen (100 ile 3 milyon arası): 0–100 yüzde. */
export const SIRA_MIN = 100;
export const SIRA_MAX = 3_000_000;
export function siraKonumu(v: number, min = SIRA_MIN, max = SIRA_MAX): number {
  const l = Math.log10;
  return Math.max(0, Math.min(100, ((l(Math.max(min, v)) - l(min)) / (l(max) - l(min))) * 100));
}

/**
 * Aynı okulda aynı bölümün birden çok programı olabilir: genel kontenjan, meslek lisesi (M.T.O.K.),
 * KKTC uyruklu, ikinci öğretim, ayrı kampüs... Listelerde hepsi "Fırat Üniversitesi" diye görünüp karışmasın diye
 * program adının sonundaki bu ekler okunur bir etikete çevrilir. Burs ve öğretim dili burada yok (ayrıca yazılıyor).
 */
export function programEkleri(programAdi: string): string[] {
  const ekler: string[] = [];
  let ad = programAdi.trim();
  for (;;) {
    const m = ad.match(/\s*\(([^()]*)\)\s*$/);
    if (!m) break;
    const ic = m[1].trim();
    const s = sade(ic);
    ad = ad.slice(0, m.index).trim();
    if (/^(burslu|ucretli|%\s?\d+ indirimli)$/.test(s) || OGRETIM_DILI.test(s)) continue;
    if (/^m\.?t\.?o\.?k\.?$/.test(s)) ekler.unshift('Meslek lisesi kontenjanı');
    else if (s === 'kktc uyruklu') ekler.unshift('KKTC uyruklulara');
    else if (s === 'io' || s === 'ikinci ogretim') ekler.unshift('İkinci öğretim');
    else if (s === 'uzaktan ogretim') ekler.unshift('Uzaktan öğretim');
    else if (s === 'acikogretim') ekler.unshift('Açıköğretim');
    else ekler.unshift(ic);
  }
  return ekler;
}

/**
 * Öğretim dili etiketi: "İngilizce (%30)" -> "%30 İngilizce". Türkçe programlarda yalnız aynı okulda başka dilde
 * bir ikizi varsa yazılır (yoksa her satırda "Türkçe" kalabalık yapar).
 */
export function dilEtiketi(dil: string, ikizVar: boolean, cevir: (s: string) => string): string | null {
  if (dil === 'Türkçe' && !ikizVar) return null;
  const m = dil.match(/^(.*?)\s*\((%\s?\d+)\)$/);
  return m ? `${m[2].replace(/\s/g, '')} ${cevir(m[1])}` : cevir(dil);
}

/** Listede aynı okulda aynı bölümün başka dilde programı olan okullar. */
export function dilIkizleri(l: { universiteId: number; ogretimDili: string }[]): Set<number> {
  const diller = new Map<number, Set<string>>();
  for (const x of l) diller.set(x.universiteId, (diller.get(x.universiteId) ?? new Set()).add(x.ogretimDili));
  return new Set([...diller].filter(([, d]) => d.size > 1).map(([id]) => id));
}
