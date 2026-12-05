/*
 * Dil desteği (Türkçe / İngilizce).
 *
 * Metinler kodda Türkçe yazılır ve t('...') ile sarılır. İngilizce seçiliyse en.ts sözlüğündeki
 * karşılığı gösterilir; karşılık yoksa Türkçe metin kalır (geliştirirken konsola uyarı düşer).
 * Değişken içeren metinler: t('{n} program', { n: 12 }).
 *
 * Dil değişince sayfa yeniden yüklenir: ana sayfadaki haritalar ve sahne açılışta bir kez kuruluyor.
 * Üniversite, şehir ve ilçe adları özel isim olduğu için çevrilmez.
 */
import { EN } from './en';

export type Dil = 'tr' | 'en';

const ANAHTAR = 'unirota-dil';

function kayitliDil(): Dil {
  for (const depo of [() => localStorage, () => sessionStorage]) {
    try {
      const d = depo().getItem(ANAHTAR);
      if (d === 'tr' || d === 'en') return d;
    } catch {
      /* depolama kapalı */
    }
  }
  return 'tr';
}

/** Sayfa açıldığında seçili dil. Değişmesi için dilDegistir() sayfayı yeniden yükler. */
export const DIL: Dil = kayitliDil();
export const YEREL = DIL === 'en' ? 'en-US' : 'tr-TR';
document.documentElement.lang = DIL;

const eksikler = new Set<string>();

export function t(metin: string, degerler?: Record<string, string | number>): string {
  let s = metin;
  if (DIL === 'en') {
    const k = EN[metin];
    if (k !== undefined) s = k;
    else if (import.meta.env.DEV && !eksikler.has(metin)) {
      eksikler.add(metin);
      console.warn('[çeviri yok]', metin);
    }
  }
  if (degerler) s = s.replace(/\{(\w+)\}/g, (m, ad: string) => (ad in degerler ? String(degerler[ad]) : m));
  return s;
}

/** Sayıyı seçili dile göre biçimler: 85.000 (TR) / 85,000 (EN). */
/** Sayıyı yerel biçimde yazar; boş (null) ya da geçersizse "–". */
export const sayi = (n: number | null | undefined) => (n === null || n === undefined || !Number.isFinite(n) ? '–' : Math.round(n).toLocaleString(YEREL));

/** Puanı iki ondalıkla yazar (452,31 / 452.31); boşsa "–". */
export const puanYaz = (n: number | null | undefined) =>
  n === null || n === undefined || !Number.isFinite(n) ? '–' : n.toLocaleString(YEREL, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Kodda Türkçe yazılmış hazır sayı metnini ("9.840 → 3.120") seçili dile çevirir. */
export const sayiMetni = (s: string) => (DIL === 'en' ? s.replace(/(\d)\.(\d)/g, '$1,$2') : s);

/** Dili kaydeder ve sayfayı yeniden yükler. onceki: yeniden yüklenince açılacak sayfa (önizleme için). */
export function dilDegistir(d: Dil) {
  let kaydedildi = false;
  for (const depo of [() => localStorage, () => sessionStorage]) {
    try {
      depo().setItem(ANAHTAR, d);
      kaydedildi = true;
      break;
    } catch {
      /* sıradaki depoyu dene */
    }
  }
  if (!kaydedildi) return;
  dispatchEvent(new Event('unirota:dil-oncesi'));
  try {
    sessionStorage.setItem(KAYDIRMA, JSON.stringify({ y: Math.round(scrollY), yol: location.pathname + location.search }));
  } catch {
    /* depolama kapalı: sayfa en üste döner */
  }
  location.reload();
}

/** Bölüm ve program adları çevrilmez, hep Türkçe kalır (grup, pano ve sütun adları çevrilir). */
export const isim = (s: string): string => s;

/*
 * Dil değişince sayfa yeniden yüklenir; kullanıcı kaldığı yerde kalsın diye kaydırma konumu saklanır.
 * İçerik veriyle sonradan dolduğu için sayfa yeterince uzayana kadar (en çok 6 sn) konuma gidilmeye çalışılır.
 * Kullanıcı kendisi kaydırmaya başlarsa denemeler durur.
 */
const KAYDIRMA = 'unirota-dil-kaydirma';
(function kaydirmayiGeriYukle() {
  // index.html'deki küçük betik, kayıtlı konum varsa sayfayı hemen gizler; burada konuma gidilince gösterilir.
  const kok = document.documentElement;
  const goster = () => {
    kok.style.visibility = '';
  };
  let kayit: { y: number; yol: string } | null = null;
  try {
    const h = sessionStorage.getItem(KAYDIRMA);
    sessionStorage.removeItem(KAYDIRMA);
    kayit = h ? JSON.parse(h) : null;
  } catch {
    goster();
    return;
  }
  if (!kayit || kayit.yol !== location.pathname + location.search || kayit.y < 50) {
    goster();
    return;
  }
  const hedef = kayit.y;
  let bitti = false;
  // Sayfa kaydırma konumuna varana kadar gizli kalır; böylece önce en üstün görünüp sonra aşağı atlama yaşanmaz.
  kok.style.visibility = 'hidden';
  const dur = () => {
    bitti = true;
    goster();
  };
  try {
    history.scrollRestoration = 'manual';
  } catch {
    /* eski tarayıcı */
  }
  for (const o of ['wheel', 'touchstart', 'keydown', 'mousedown']) addEventListener(o, dur, { passive: true, once: true });
  const baslangic = Date.now();
  let ilk: number | undefined;
  const dene = () => {
    if (bitti) return;
    const yukseklik = document.documentElement.scrollHeight - innerHeight;
    if (yukseklik >= hedef) {
      scrollTo({ top: hedef, behavior: 'instant' });
      ilk ??= Date.now();
      // Sayfanın kendi açılış kodu konumu başa alabilir: konum biraz tutulduktan sonra göster.
      if (Date.now() - ilk > 600) {
        goster();
        return;
      }
    } else if (Date.now() - baslangic > 5000) {
      scrollTo({ top: Math.max(0, yukseklik), behavior: 'instant' });
      goster();
      return;
    }
    setTimeout(dene, 60);
  };
  setTimeout(dene, 60);
})();
