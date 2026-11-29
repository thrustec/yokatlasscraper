/*
 * Sayfaların veri kapısı: program, üniversite ve il bilgisi.
 *
 * Örnek modda veri src/data/ornekKatalog.ts'den gelir.
 * Gerçek modda Emre'nin API'si (GET /api/db/read) ile analytics şemasındaki site_*_v1 görünümleri
 * okunur. Görünümler ham YÖK Atlas satırlarından (core_v2) okuduğu için veritabanında veri değişince
 * site de kendiliğinden değişir. Görünümlerin SQL'i: db/site_gorunumleri.sql. Tablo adları değişirse
 * yalnız aşağıdaki TABLOLAR nesnesi güncellenir. Ayrıntı: Emre için yazılan backend notu
 *
 * API sayfa başına en çok 100 satır veriyor (VITE_API_SAYFA). Program listesi bir kez sayfa sayfa
 * indirilip tarayıcıda süzülüyor; tek bir programın yılları ise filters ile tek istekte geliyor.
 */
import * as ornek from '../data/ornekKatalog';
import type { BolumIstihdam, Burs, IlOzet, IlProfili, ProgramDetay, ProgramOzet, UniTuru, UniversiteDetay, UniversiteOzet, YilVerisi } from '../data/tipler';
import { PUAN_TURLERI } from '../data/sabitler';
import { adDuzelt } from '../lib/metin';
import { bolumAdiCikar, bolumGrubu, bolumOzetleri, bolumSlug, type BolumOzet } from '../lib/bolumler';
import { API_SAYFA, DOSYA_MOD, ORNEK_MOD } from './ayarlar';
import { siraFarki } from '../lib/sira';
import { bekle } from './istemci';
import { tabloOku } from './veri';

/** Frontend'in beklediği analytics tabloları ve sıralama kolonları. */
export const TABLOLAR = {
  programlar: { ad: 'site_programlar_v1', sira: 'program_id' },
  universiteler: { ad: 'site_universiteler_v1', sira: 'universite_id' },
  programYillari: { ad: 'site_program_yillari_v1', sira: 'program_id' },
  /** Dış veri (TÜİK, SEGE, EVDS, OpenAlex) henüz veritabanında yok; gelince bu ad kullanılacak. */
  ilProfili: { ad: 'site_il_profili_v1', sira: 'il_plaka' },
  /** TÜİK mezun istihdamı, bölüm × yıl (bkz. devir notu) */
  bolumIstihdam: { ad: 'site_bolum_istihdam_v1', sira: 'bolum_adi' },
} as const;

/** Gerçek modda sayfa boyu API'nin sınırı; dosya modunda dosya zaten tek parça, büyük sayfa yeter. */
const SAYFA = DOSYA_MOD ? 50_000 : API_SAYFA;
/** Aynı anda gönderilen sayfa isteği: sayfa küçükse (API'nin 100 satır sınırı) paralel, büyükse tek tek. */
const ESZAMANLI = SAYFA >= 5000 ? 1 : 6;
const onbellek = new Map<string, Promise<Record<string, unknown>[]>>();

/** Bir tablonun tamamını sayfa sayfa okur (oturum boyunca bir kez). */
function tumTablo(ad: string, sira: string): Promise<Record<string, unknown>[]> {
  let p = onbellek.get(ad);
  if (!p) {
    p = (async () => {
      const satirlar: Record<string, unknown>[] = [];
      for (let baslangic = 0; ; baslangic += SAYFA * ESZAMANLI) {
        const parcalar = await Promise.all(
          Array.from({ length: ESZAMANLI }, (_, i) =>
            tabloOku<Record<string, unknown>>(ad, { order_by: sira, limit: SAYFA, offset: baslangic + i * SAYFA }),
          ),
        );
        let bitti = false;
        for (const y of parcalar) {
          satirlar.push(...y.data);
          if (y.data.length < SAYFA) bitti = true;
        }
        if (bitti) break;
      }
      return satirlar;
    })();
    p.catch(() => onbellek.delete(ad));
    onbellek.set(ad, p);
  }
  return p;
}

/** TÜİK mezun istihdamı tablosu veritabanına eklenince true yapılır (bkz. devir notu). */
const ISTIHDAM_TABLOSU_VAR = false;

const sayiAl = (v: unknown) => (v === null || v === undefined || v === '' ? null : Number(v));

/** YÖK Atlas'taki büyük harfli adlar ("BOLU ABANT İZZET BAYSAL ÜNİVERSİTESİ") okunur hale getirilir. */
const adOku = (v: unknown) => adDuzelt(String(v ?? ''));
/** Veritabanında "VAKIF" ya da "Vakıf" gelebilir. */
const turOku = (v: unknown): UniTuru | null => {
  const s = String(v ?? '').toLocaleUpperCase('tr-TR');
  return s === 'VAKIF' ? 'Vakıf' : s === 'DEVLET' ? 'Devlet' : null;
};
/** Ham YÖK adları da kabul edilir ("Burslu", "%50 İndirimli"). */
const BURS_ADI: Record<string, Burs> = {
  'tam burslu': 'Tam burslu', burslu: 'Tam burslu', '%50 indirimli': '%50 indirimli', '%25 indirimli': '%25 indirimli', ücretli: 'Ücretli',
};
const bursOku = (v: unknown): Burs | null => (v ? (BURS_ADI[String(v).toLocaleLowerCase('tr-TR')] ?? null) : null);

/**
 * Site şimdilik yalnız Türkiye'deki lisans programlarını gösteriyor: önlisans (TYT), KKTC ve yurt dışı
 * programları veritabanında var ama burada ayıklanıyor.
 */
function sitedeGosterilir(r: Record<string, unknown>): boolean {
  const il = Number(r.il_plaka);
  return (PUAN_TURLERI as string[]).includes(String(r.puan_turu)) && turOku(r.universite_turu) !== null && il >= 1 && il <= 81;
}

function programSatiri(r: Record<string, unknown>): ProgramOzet {
  return {
    id: Number(r.program_id),
    ad: String(r.program_adi),
    // ETL bolum_adi verirse o; yoksa program adındaki burs / dil / İÖ ekleri atılarak bulunur.
    bolum: r.bolum_adi ? String(r.bolum_adi) : bolumAdiCikar(String(r.program_adi)),
    universiteId: Number(r.universite_id),
    universiteAd: adOku(r.universite_adi),
    universiteKisa: r.universite_kisa_adi ? String(r.universite_kisa_adi) : adOku(r.universite_adi),
    il: Number(r.il_plaka),
    ilAd: adOku(r.il_adi),
    tur: turOku(r.universite_turu) ?? 'Devlet',
    puanTuru: String(r.puan_turu) as ProgramOzet['puanTuru'],
    tabanSira: sayiAl(r.taban_basari_sirasi),
    tabanPuan: sayiAl(r.taban_puan),
    kontenjan: Number(r.kontenjan),
    yerlesen: Number(r.yerlesen ?? 0),
    ogretimDili: String(r.ogretim_dili || 'Türkçe'),
    burs: bursOku(r.burs_turu),
    ucret: sayiAl(r.ucret),
  };
}

function universiteSatiri(r: Record<string, unknown>): UniversiteOzet {
  return {
    id: Number(r.universite_id),
    ad: adOku(r.universite_adi),
    kisa: r.universite_kisa_adi ? String(r.universite_kisa_adi) : adOku(r.universite_adi),
    il: Number(r.il_plaka),
    ilAd: adOku(r.il_adi),
    tur: turOku(r.universite_turu) ?? 'Devlet',
    // Kampüs koordinatı henüz veritabanında yok (bkz. devir notu); yoksa NaN kalır ve kullanılmaz.
    lat: sayiAl(r.enlem) ?? NaN,
    lon: sayiAl(r.boylam) ?? NaN,
  };
}

// ---------------------------------------------------------------------------

export async function programlariGetir(): Promise<ProgramOzet[]> {
  if (ORNEK_MOD) return ornek.tumProgramlar();
  return (await tumTablo(TABLOLAR.programlar.ad, TABLOLAR.programlar.sira)).filter(sitedeGosterilir).map(programSatiri);
}

export async function universiteleriGetir(): Promise<UniversiteOzet[]> {
  if (ORNEK_MOD) return ornek.tumUniversiteler();
  // Yalnız sitede gösterilen (lisans, Türkiye) programı olan üniversiteler.
  const [satirlar, ps] = await Promise.all([tumTablo(TABLOLAR.universiteler.ad, TABLOLAR.universiteler.sira), programlariGetir()]);
  const olanlar = new Set(ps.map((x) => x.universiteId));
  return satirlar.filter((r) => olanlar.has(Number(r.universite_id))).map(universiteSatiri);
}

export async function illeriGetir(): Promise<IlOzet[]> {
  if (ORNEK_MOD) return ornek.tumIller();
  const [ps, us] = await Promise.all([programlariGetir(), universiteleriGetir()]);
  const m = new Map<number, IlOzet>();
  for (const u of us) {
    const o = m.get(u.il) ?? { plaka: u.il, ad: u.ilAd, universiteSayisi: 0, programSayisi: 0 };
    o.universiteSayisi++;
    m.set(u.il, o);
  }
  for (const p of ps) {
    // Üniversitesinin merkezi başka ilde olan programlar da kendi ilinde sayılır.
    const o = m.get(p.il) ?? { plaka: p.il, ad: p.ilAd, universiteSayisi: 0, programSayisi: 0 };
    o.programSayisi++;
    m.set(p.il, o);
  }
  return [...m.values()];
}

export async function programDetayiGetir(id: number): Promise<ProgramDetay | null> {
  if (ORNEK_MOD) {
    await bekle(120);
    return ornek.programDetayi(id);
  }
  const ps = await programlariGetir();
  const p = ps.find((x) => x.id === id);
  if (!p) return null;
  // Yalnız bu programın yılları (en çok 4 satır), tek istekte.
  const yanit = await tabloOku<Record<string, unknown>>(TABLOLAR.programYillari.ad, { order_by: 'yil', filtre: { program_id: id } });
  const yillar: YilVerisi[] = yanit.data
    .map((r) => ({
      yil: Number(r.yil),
      tabanSira: sayiAl(r.taban_basari_sirasi),
      tabanPuan: sayiAl(r.taban_puan),
      kontenjan: sayiAl(r.kontenjan),
      yerlesen: Number(r.yerlesen ?? 0),
    }))
    .sort((a, b) => a.yil - b.yil);
  const ref = p.tabanSira;
  const digerleri = ps
    .filter((x): x is ProgramOzet & { tabanSira: number } => x.bolum === p.bolum && x.id !== p.id && x.tabanSira !== null)
    .sort((a, b) => (ref === null ? a.tabanSira - b.tabanSira : Math.abs(a.tabanSira - ref) - Math.abs(b.tabanSira - ref)))
    .slice(0, 6)
    .sort((a, b) => siraFarki(a.tabanSira, b.tabanSira));
  return { ...p, yillar, digerleri };
}

export async function universiteDetayiGetir(id: number): Promise<UniversiteDetay | null> {
  if (ORNEK_MOD) {
    await bekle(120);
    return ornek.universiteDetayi(id);
  }
  const [satirlar, ps] = await Promise.all([tumTablo(TABLOLAR.universiteler.ad, TABLOLAR.universiteler.sira), programlariGetir()]);
  const ham = satirlar.find((r) => Number(r.universite_id) === id);
  if (!ham) return null;
  const u = universiteSatiri(ham);
  const programlar = ps.filter((x) => x.universiteId === id).sort((a, b) => siraFarki(a.tabanSira, b.tabanSira));
  return {
    ...u,
    programSayisi: programlar.length,
    kontenjan: programlar.reduce((a, x) => a + x.kontenjan, 0),
    // Öğrenci, yayın ve uzaklık kolonları ETL'den bekleniyor (bkz. devir notu); yoksa 0 ve sayfada gizli.
    ogrenci: sayiAl(ham.ogrenci_sayisi) ?? 0,
    yayin: sayiAl(ham.yayin_sayisi) ?? 0,
    merkezeKm: sayiAl(ham.merkeze_km) ?? 0,
    programlar,
  };
}

/** Tüm programların yıllık verisi: program id → eskiden yeniye yıllar. Analiz panelindeki panolar kullanır. */
export async function tumYillariGetir(): Promise<Map<number, YilVerisi[]>> {
  if (ORNEK_MOD) {
    await bekle(150);
    return ornek.tumYillar();
  }
  const m = new Map<number, YilVerisi[]>();
  for (const r of await tumTablo(TABLOLAR.programYillari.ad, TABLOLAR.programYillari.sira)) {
    const id = Number(r.program_id);
    const l = m.get(id) ?? [];
    l.push({
      yil: Number(r.yil),
      tabanSira: sayiAl(r.taban_basari_sirasi),
      tabanPuan: sayiAl(r.taban_puan),
      kontenjan: sayiAl(r.kontenjan),
      yerlesen: Number(r.yerlesen ?? 0),
    });
    m.set(id, l);
  }
  m.forEach((l) => l.sort((a, b) => a.yil - b.yil));
  return m;
}

/** 81 ilin profili (dış veri + üniversite özeti). */
export async function ilProfilleriGetir(): Promise<IlProfili[]> {
  if (ORNEK_MOD) {
    await bekle(120);
    return ornek.ilProfilleri();
  }
  const [ps, us] = await Promise.all([programlariGetir(), universiteleriGetir()]);
  // Dış veri (TÜİK, SEGE, EVDS, OpenAlex) henüz veritabanında yok: tablo gelene kadar o kolonlar
  // örnek, il başına üniversite / program / kontenjan sayıları gerçek veriden.
  const satirlar = DOSYA_MOD ? null : await tumTablo(TABLOLAR.ilProfili.ad, TABLOLAR.ilProfili.sira).catch(() => null);
  if (!satirlar) {
    return ornek.ilProfilleri().map((il) => {
      const ilinkiler = ps.filter((x) => x.il === il.plaka);
      return {
        ...il,
        universiteSayisi: us.filter((u) => u.il === il.plaka).length,
        programSayisi: ilinkiler.length,
        kontenjan: ilinkiler.reduce((a, x) => a + x.kontenjan, 0),
      };
    });
  }
  return satirlar.map((r) => {
    const plaka = Number(r.il_plaka);
    const ilinkiler = ps.filter((x) => x.il === plaka);
    return {
      plaka,
      ad: String(r.il_adi),
      nufus: Number(r.nufus),
      genc: Number(r.nufus_18_24),
      gsyhKisi: Number(r.kisi_basi_gsyh),
      segeSira: Number(r.sege_sira),
      kiraArtis: Number(r.kira_yillik_degisim),
      universiteSayisi: us.filter((u) => u.il === plaka).length,
      programSayisi: ilinkiler.length,
      kontenjan: ilinkiler.reduce((a, x) => a + x.kontenjan, 0),
      yayin: Number(r.yayin ?? 0),
    };
  });
}

/**
 * "Sıram var" sayfasının verisi: bir puan türündeki programlar ve dört yıllık taban sıraları.
 * Bugün tüm tablolar indirilip tarayıcıda süzülüyor. Backend'de süzgeçli uç açılınca
 * (bkz. Emre için yazılan backend notu, "Sıram var" bölümü) yalnız bu fonksiyon değişecek.
 */
export async function siraVerisiGetir(puanTuru: string): Promise<{ programlar: ProgramOzet[]; yillar: Map<number, YilVerisi[]> }> {
  const [ps, yillar] = await Promise.all([programlariGetir(), tumYillariGetir()]);
  return { programlar: ps.filter((x) => x.puanTuru === puanTuru), yillar };
}

// ---------------------------------------------------------------------------
// Bölümler

export interface BolumDetay extends BolumOzet {
  /** Bu bölümün bütün programları (taban sırasına göre, girmesi en zor önce) */
  programlar: ProgramOzet[];
  /** Program id → dört yıllık veri (giriş isteyen eğilim grafiği için) */
  yillar: Map<number, YilVerisi[]>;
  /** TÜİK mezun istihdamı; bu bölüm için veri yoksa null */
  istihdam: BolumIstihdam | null;
}

/** Bütün bölümlerin özeti (/bolumler). Programlardan hesaplanır. */
export async function bolumleriGetir(): Promise<BolumOzet[]> {
  return bolumOzetleri(await programlariGetir());
}

/** Bir bölümün mezun istihdamı (TÜİK). Tablo henüz yoksa ya da bölüm eşleşmiyorsa null. */
export async function bolumIstihdamGetir(ad: string): Promise<BolumIstihdam | null> {
  // TÜİK istihdam verisi henüz veritabanında yok: tablo gelene kadar örnek.
  if (ORNEK_MOD || DOSYA_MOD || !ISTIHDAM_TABLOSU_VAR) return ornek.bolumIstihdami(ad, bolumGrubu(ad));
  try {
    const satirlar = (await tumTablo(TABLOLAR.bolumIstihdam.ad, TABLOLAR.bolumIstihdam.sira)).filter((r) => String(r.bolum_adi) === ad);
    if (!satirlar.length) return null;
    satirlar.sort((a, b) => Number(a.yil) - Number(b.yil));
    const son = satirlar[satirlar.length - 1];
    return {
      yillar: satirlar.map((r) => ({ yil: Number(r.yil), oran: Number(r.istihdam_orani) })),
      ilkIsAy: sayiAl(son.ilk_is_suresi_ay),
    };
  } catch {
    return null;
  }
}

/** /bolum/:slug sayfasının verisi. Bölüm yoksa null. */
export async function bolumDetayiGetir(slug: string): Promise<BolumDetay | null> {
  if (ORNEK_MOD) await bekle(120);
  const [ps, yillar] = await Promise.all([programlariGetir(), tumYillariGetir()]);
  const programlar = ps.filter((x) => bolumSlug(x.bolum) === slug).sort((a, b) => siraFarki(a.tabanSira, b.tabanSira));
  if (!programlar.length) return null;
  const ozet = bolumOzetleri(programlar)[0];
  const istihdam = await bolumIstihdamGetir(ozet.ad);
  return { ...ozet, programlar, yillar, istihdam };
}
