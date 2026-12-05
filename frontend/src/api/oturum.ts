/*
 * Giriş / oturum istekleri.
 *
 * Bugün backend'de hazır olan: POST /api/auth/login  -> 200 {id, username} | 401 | 422 | 503
 * Emre'den beklenenler (Emre için yazılan backend notu):
 *   - login başarılı olunca HttpOnly oturum çerezi kurması
 *   - GET  /api/auth/me     -> 200 {id, username} | 401
 *   - POST /api/auth/logout -> 204
 */
import { SAHTE_OTURUM } from './ayarlar';
import { t } from '../i18n';
import { ApiHatasi, bekle, istek } from './istemci';

export interface Kullanici {
  id: number;
  username: string;
}

// ---- Örnek mod: tarayıcı sekmesinde saklanan sahte oturum ----
const ORNEK_ANAHTAR = 'unirota-ornek-oturum';
/** Örnek modda giriş yapılabilen hesap. Gerçek modda kullanılmaz. */
export const ORNEK_HESAP = { username: 'demo', password: 'unirota' } as const;

function ornekOku(): Kullanici | null {
  try {
    const s = sessionStorage.getItem(ORNEK_ANAHTAR);
    return s ? (JSON.parse(s) as Kullanici) : null;
  } catch {
    return null;
  }
}
function ornekYaz(k: Kullanici | null) {
  try {
    if (k) sessionStorage.setItem(ORNEK_ANAHTAR, JSON.stringify(k));
    else sessionStorage.removeItem(ORNEK_ANAHTAR);
  } catch {
    /* gizli sekme vb. */
  }
}
// Örnek mod sessionStorage'a yazamazsa (gizli sekme) oturum en azından sayfa açıkken kalsın.
let ornekBellek: Kullanici | null = null;

/** Kullanıcı adı ve parolayı doğrular; başarılıysa kullanıcıyı döndürür. */
export async function girisYap(username: string, password: string): Promise<Kullanici> {
  if (SAHTE_OTURUM) {
    await bekle(450);
    if (!username.trim() || !password) throw new ApiHatasi(422, 'Eksik alan');
    if (username.trim().toLocaleLowerCase('tr-TR') !== ORNEK_HESAP.username || password !== ORNEK_HESAP.password) {
      throw new ApiHatasi(401, 'Invalid credentials');
    }
    const k = { id: 1, username: ORNEK_HESAP.username };
    ornekBellek = k;
    ornekYaz(k);
    return k;
  }
  return istek<Kullanici>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });
}

/** Açık bir oturum varsa kullanıcıyı, yoksa null döndürür. */
export async function oturumuGetir(): Promise<Kullanici | null> {
  if (SAHTE_OTURUM) return ornekBellek ?? ornekOku();
  try {
    return await istek<Kullanici>('/api/auth/me');
  } catch (e) {
    // 401: oturum yok. 404: backend bu ucu henüz yazmadı; giriş yapılmamış say.
    if (e instanceof ApiHatasi && (e.durum === 401 || e.durum === 404)) return null;
    throw e;
  }
}

export async function cikisYap(): Promise<void> {
  if (SAHTE_OTURUM) {
    ornekBellek = null;
    ornekYaz(null);
    return;
  }
  try {
    await istek<void>('/api/auth/logout', { method: 'POST' });
  } catch (e) {
    if (!(e instanceof ApiHatasi && (e.durum === 401 || e.durum === 404))) throw e;
  }
}

/** Giriş formunda gösterilecek, herkesin anlayacağı hata metni. */
export function girisHataMetni(e: unknown): string {
  if (e instanceof ApiHatasi) {
    if (e.durum === 401) return t('Kullanıcı adı veya parola hatalı.');
    if (e.durum === 422) return t('Kullanıcı adını ve parolayı yaz.');
    if (e.durum === 429) return t('Çok fazla deneme yaptın. Biraz bekleyip tekrar dene.');
  }
  return t('Şu an bağlanamıyoruz. Biraz sonra tekrar dene.');
}
