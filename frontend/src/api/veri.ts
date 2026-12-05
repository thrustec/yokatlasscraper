/*
 * Analiz verisi okuma.
 *
 * Dosya modunda (VITE_API_MODE=dosya) aynı tablolar public/veri/<tablo>.json dosyalarından okunur.
 * Herkese açık veri (Emre'nin API'si): GET /api/db/read?table=...&order_by=...&direction=asc|desc
 *   &filters={"kolon":deger}&limit=...&offset=...  -> 200 {table, data: [...], limit, offset}
 * Tablolar analytics şemasındaki site_*_v1 görünümleri (bkz. db/site_gorunumleri.sql).
 * Giriş isteyen (yetkili) analizler için Emre'nin ayrı uçlar açması bekleniyor; bkz. Emre için yazılan backend notu.
 */
import { DOSYA_MOD, ORNEK_MOD } from './ayarlar';
import { ApiHatasi, istek } from './istemci';

export interface OkumaYaniti<T> {
  table: string;
  data: T[];
  limit: number;
  offset: number;
}

export interface OkumaSecenekleri {
  order_by: string;
  limit?: number;
  offset?: number;
  /** Eşitlik süzgeci, ör. {program_id: 100100262}. API'ye filters=JSON olarak gider. */
  filtre?: Record<string, string | number>;
}

/** Örnek ve dosya modunda süzgeç tarayıcıda uygulanır (API'deki gibi kolon = değer). */
function suz(satirlar: Record<string, unknown>[], filtre?: Record<string, string | number>) {
  if (!filtre) return satirlar;
  const ciftler = Object.entries(filtre);
  return satirlar.filter((r) => ciftler.every(([k, v]) => String(r[k]) === String(v)));
}

type OrnekTablolar = Record<string, () => Record<string, unknown>[]>;
let ornekTablolar: OrnekTablolar | null = null;
/** Örnek modda tablo adı -> örnek satırlar. Örnek veri modülü ilk istekte yüklenir. */
export function ornekTablolariKaydet(t: OrnekTablolar) {
  ornekTablolar = { ...(ornekTablolar ?? {}), ...t };
}

/** Satırları API'deki gibi order_by'a göre sıralar ("-kolon" = tersten). */
function sirala(satirlar: Record<string, unknown>[], orderBy: string) {
  const anahtar = orderBy.replace(/^-/, '');
  const ters = orderBy.startsWith('-');
  return [...satirlar].sort((a, b) => {
    const x = a[anahtar] as number | string;
    const y = b[anahtar] as number | string;
    return (x < y ? -1 : x > y ? 1 : 0) * (ters ? -1 : 1);
  });
}

/** Dosya modu: public/veri/<tablo>.json bir kez indirilir, sıralı hali saklanır. */
const dosyaOnbellek = new Map<string, Promise<Record<string, unknown>[]>>();
function dosyaTablosu(table: string, orderBy: string) {
  const anahtar = `${table}|${orderBy}`;
  let p = dosyaOnbellek.get(anahtar);
  if (!p) {
    p = fetch(`${import.meta.env.BASE_URL}veri/${table}.json`).then(async (y) => {
      if (!y.ok) throw new ApiHatasi(y.status, `"${table}" veri dosyası yok.`);
      return sirala((await y.json()) as Record<string, unknown>[], orderBy);
    });
    p.catch(() => dosyaOnbellek.delete(anahtar));
    dosyaOnbellek.set(anahtar, p);
  }
  return p;
}

export async function tabloOku<T>(table: string, s: OkumaSecenekleri): Promise<OkumaYaniti<T>> {
  const limit = s.limit ?? 100;
  const offset = s.offset ?? 0;
  if (ORNEK_MOD) {
    const uret = ornekTablolar?.[table];
    if (!uret) throw new Error(`Örnek veride "${table}" tablosu yok.`);
    const satirlar = suz(sirala(uret(), s.order_by), s.filtre);
    return { table, data: satirlar.slice(offset, offset + limit) as T[], limit, offset };
  }
  if (DOSYA_MOD) {
    const satirlar = suz(await dosyaTablosu(table, s.order_by), s.filtre);
    return { table, data: satirlar.slice(offset, offset + limit) as T[], limit, offset };
  }
  // API sırayı "order_by=kolon&direction=desc" biçiminde alıyor; "-kolon" yazımı burada çevrilir.
  const q = new URLSearchParams({
    table,
    order_by: s.order_by.replace(/^-/, ''),
    direction: s.order_by.startsWith('-') ? 'desc' : 'asc',
    limit: String(limit),
    offset: String(offset),
  });
  if (s.filtre) q.set('filters', JSON.stringify(s.filtre));
  return istek<OkumaYaniti<T>>(`/api/db/read?${q}`);
}
