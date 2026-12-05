import { API_URL } from './ayarlar';

/** Backend'den 2xx dışında bir yanıt geldiğinde ya da bağlantı kurulamadığında atılır. */
export class ApiHatasi extends Error {
  /** HTTP durum kodu. Bağlantı hiç kurulamadıysa 0. */
  readonly durum: number;
  constructor(durum: number, mesaj: string) {
    super(mesaj);
    this.name = 'ApiHatasi';
    this.durum = durum;
  }
}

/**
 * Backend'e JSON isteği gönderir.
 * credentials: 'include' -> oturum çerezi (HttpOnly) her istekle gider. Bkz. Emre için yazılan backend notu.
 */
export async function istek<T>(yol: string, secenek: RequestInit = {}): Promise<T> {
  let yanit: Response;
  try {
    yanit = await fetch(API_URL + yol, {
      credentials: 'include',
      ...secenek,
      headers: {
        Accept: 'application/json',
        ...(secenek.body ? { 'Content-Type': 'application/json' } : {}),
        ...secenek.headers,
      },
    });
  } catch {
    throw new ApiHatasi(0, 'Sunucuya ulaşılamadı.');
  }
  if (!yanit.ok) {
    let mesaj = yanit.statusText;
    try {
      const govde = (await yanit.json()) as { detail?: unknown };
      if (typeof govde.detail === 'string') mesaj = govde.detail;
    } catch {
      /* gövde JSON değil */
    }
    throw new ApiHatasi(yanit.status, mesaj);
  }
  if (yanit.status === 204) return undefined as T;
  return (await yanit.json()) as T;
}

/** Küçük bir bekleme; örnek modda gerçek ağ gecikmesini taklit etmek için. */
export const bekle = (ms: number) => new Promise((r) => setTimeout(r, ms));
