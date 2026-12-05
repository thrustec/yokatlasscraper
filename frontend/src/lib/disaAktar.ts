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
    // Türkçe Excel (ayraç ";") ondalık için virgül bekler.
    const s = v === null ? '' : typeof v === 'number' && ayrac === ';' ? String(v).replace('.', ',') : String(v);
    return /[";\n,]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return '﻿' + [basliklar, ...satirlar].map((r) => r.map(hucre).join(ayrac)).join('\r\n');
}

/** XLSX dosyası olarak indirir. Yazıcı yalnız bu çağrıda yüklenir. */
export async function xlsxIndir(ad: string, basliklar: string[], satirlar: (string | number | null)[][], sayfaAdi?: string) {
  const { xlsxYap } = await import('./xlsx');
  const bayt = xlsxYap(basliklar, satirlar, sayfaAdi);
  const blob = new Blob([bayt as BlobPart], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = ad;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
