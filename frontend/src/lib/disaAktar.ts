/**
 * Seçili listeyi CSV ya da JSON dosyası olarak indirir.
 * CSV başına BOM eklenir ki Excel Türkçe karakterleri doğru açsın; Türkçe Excel ayraç olarak ";" bekler.
 */
export function dosyaIndir(ad: string, icerik: string, tur: string) {
  const blob = new Blob([icerik], { type: tur });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = ad;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function csvYap(basliklar: string[], satirlar: (string | number | null)[][], ayrac = ';'): string {
  const hucre = (v: string | number | null) => {
    const s = v === null ? '' : String(v);
    return /[";\n,]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return '﻿' + [basliklar, ...satirlar].map((r) => r.map(hucre).join(ayrac)).join('\r\n');
}
