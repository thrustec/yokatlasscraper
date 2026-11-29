/** Açık/koyu tema ayarı. Ana sayfa (homeLegacy.js) de aynı anahtarı kullanır. */
const TEMA = 'unirota-tema';
const root = document.documentElement;

export function koyuMu(): boolean {
  return root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
}

/**
 * Seçilen temayı saklar. localStorage kapalıysa (ör. claude.ai önizlemesi) sessionStorage'a yazar;
 * yoksa dil değişince sayfa yeniden yüklenirken seçim kaybolur ve sistem teması (çoğu zaman koyu) gelir.
 * Okuma index.html'deki küçük betikte, aynı sırayla.
 */
export function temaKaydet(deger: string) {
  for (const depo of [() => localStorage, () => sessionStorage]) {
    try {
      depo().setItem(TEMA, deger);
      return;
    } catch {
      /* sıradaki depoyu dene */
    }
  }
}

export function temayiDegistir() {
  root.dataset.theme = koyuMu() ? 'light' : 'dark';
  temaKaydet(root.dataset.theme);
  // Ana sayfadaki haritalar bu olayı dinleyip renklerini günceller.
  dispatchEvent(new Event('unirota:tema'));
}
