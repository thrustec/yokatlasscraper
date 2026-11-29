/** Ortam ayarları. Değerler .env dosyalarından gelir (bkz. .env.example). */
export const API_URL: string = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '');

const MOD = import.meta.env.VITE_API_MODE ?? 'ornek';

/** true ise backend'e hiç gidilmez, uydurma örnek veri kullanılır. */
export const ORNEK_MOD: boolean = MOD !== 'gercek' && MOD !== 'dosya';

/**
 * true ise YÖK Atlas verisi sunucudaki veritabanından dışa aktarılmış JSON dosyalarından okunur
 * (public/veri/*.json). API hazır olana kadarki ara çözüm; tablo ve kolon adları API ile aynı.
 */
export const DOSYA_MOD: boolean = MOD === 'dosya';

/** true ise giriş / oturum backend'e gitmez, tarayıcıda taklit edilir (örnek ve dosya modunda). */
export const SAHTE_OTURUM: boolean = MOD !== 'gercek';

/** API'nin bir istekte verdiği en fazla satır (Emre'nin /api/db/read ucunda şu an 100). */
export const API_SAYFA: number = Number(import.meta.env.VITE_API_SAYFA ?? 100) || 100;
