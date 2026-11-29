/** Aramada Türkçe büyük/küçük harf ve şapka farkını yok sayan sadeleştirme. */
export function sade(s: string): string {
  return s
    .toLocaleLowerCase('tr-TR')
    .replace(/[âä]/g, 'a')
    .replace(/[îï]/g, 'i')
    .replace(/[ûü]/g, 'u')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/ş/g, 's')
    .replace(/ğ/g, 'g')
    .replace(/ı/g, 'i')
    .trim();
}

/** "85.000" / "85,000" / "85000" -> 85000; boşsa null. */
export function sayiOku(s: string | null | undefined): number | null {
  const d = (s ?? '').replace(/\D/g, '');
  return d ? Number(d) : null;
}

/** Programlardaki öğretim dilleri: önce Türkçe ve İngilizce, sonra diğerleri alfabe sırasıyla. */
export function dilListesi(ps: { ogretimDili: string }[]): string[] {
  const l = [...new Set(ps.map((x) => x.ogretimDili).filter(Boolean))];
  const once = ['Türkçe', 'İngilizce'];
  return l.sort((a, b) => {
    const x = once.indexOf(a);
    const y = once.indexOf(b);
    return (x < 0 ? 9 : x) - (y < 0 ? 9 : y) || a.localeCompare(b, 'tr');
  });
}

const KISALTMALAR = new Set(['TOBB', 'TED', 'MEF', 'İTÜ', 'ODTÜ', 'KTO', 'KKTC', 'ABD']);
const KUCUK_KELIMELER = new Set(['ve', 'de', 'da']);
/**
 * YÖK Atlas'ın büyük harfli adlarını okunur yapar: "BOLU ABANT İZZET BAYSAL ÜNİVERSİTESİ (BOLU)"
 * -> "Bolu Abant İzzet Baysal Üniversitesi". Zaten küçük harf içeren adlara dokunmaz.
 */
export function adDuzelt(s: string): string {
  const ad = s.trim();
  if (!ad || ad !== ad.toLocaleUpperCase('tr-TR')) return ad;
  return ad
    .replace(/\s*\([^()]*\)$/, '')
    .split(/\s+/)
    .map((k, i) => {
      if (KISALTMALAR.has(k)) return k;
      const kucuk = k.toLocaleLowerCase('tr-TR');
      if (i > 0 && KUCUK_KELIMELER.has(kucuk)) return kucuk;
      return kucuk.replace(/(^|[(\-/])(\p{L})/gu, (_m, o: string, h: string) => o + h.toLocaleUpperCase('tr-TR'));
    })
    .join(' ');
}
