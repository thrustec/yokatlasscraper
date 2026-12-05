/*
 * Gerçek veride bazı değerler boş gelir: kimsenin yerleşmediği programın taban sırası yoktur,
 * YÖK Atlas geçmiş yılların kontenjanını vermez. Bu yardımcılar boş (null) değerleri tek yerden ele alır.
 */

/** Sıra karşılaştırması: küçük önce, sırası olmayan (null) en sona. */
export function siraFarki(a: number | null, b: number | null): number {
  if (a === null) return b === null ? 0 : 1;
  if (b === null) return -1;
  return a - b;
}

/** Tersten (büyük önce); sırası olmayan yine en sona. */
export function siraFarkiTers(a: number | null, b: number | null): number {
  return a === null || b === null ? siraFarki(a, b) : b - a;
}

/** İlk ve son değer varsa (son - ilk) / ilk, yoksa null. */
export function degisimOrani(ilk: number | null | undefined, son: number | null | undefined): number | null {
  return ilk && son ? (son - ilk) / ilk : null;
}

/** Yerleşen / kontenjan (en çok 1). Kontenjan bilinmiyorsa null. */
export function dolulukOrani(y: { yerlesen: number; kontenjan: number | null } | undefined | null): number | null {
  return y && y.kontenjan ? Math.min(y.yerlesen, y.kontenjan) / y.kontenjan : null;
}

/** Boş olmayan sayılar. */
export const doluSayilar = (l: (number | null | undefined)[]): number[] => l.filter((v): v is number => typeof v === 'number' && v > 0);

/**
 * Taban sırası olmayan yıl neden boş? Kontenjan dolmadıysa "dolmadi". Kontenjan dolu (yerleşen >= kontenjan) ama sıra yoksa
 * YÖK Atlas sırayı açıklamamıştır: "aciklanmadi". Kontenjan bilinmiyorsa (geçmiş yıllar) ve yerleşen varsa da açıklanmamış sayılır.
 */
export function siraYokNedeni(y: { kontenjan: number | null; yerlesen: number } | undefined | null): 'dolmadi' | 'aciklanmadi' {
  if (!y) return 'dolmadi';
  if (y.kontenjan ? y.yerlesen >= y.kontenjan : y.yerlesen > 0) return 'aciklanmadi';
  return 'dolmadi';
}
