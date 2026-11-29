/*
 * "Sıram var" sayfasının şans tahmini. Bu bizim kendi tahminimizdir, YÖK Atlas'ta ya da hocanın
 * isterlerinde yoktur (yalnız §33 "Recommendation System" ek hedefi). Kesin bilgi (süzgeç) ile tahmin
 * sayfada ayrı gösterilir.
 *
 * Kural (sıra küçük = daha iyi):
 *   Rahat   : sıran son yılın taban sırasından en az %10 iyi VE veri olan bütün yıllarda tabandan iyi
 *   Sınırda : sıran son yılın taban sırasından iyi ya da eşit, ama Rahat değil
 *   Zor     : sıran son yılın taban sırasından en fazla %12 kötü
 *   Geri kalanlar gösterilmez.
 * Eşikler tek yerde; değişirse sayfadaki "Nasıl hesaplıyoruz?" metni de güncellenmeli.
 */
import type { YilVerisi } from '../data/tipler';

export const RAHAT_PAY = 0.1;
export const ZOR_PAY = 0.12;

/** 0 = Rahat, 1 = Sınırda, 2 = Zor, -1 = gösterilmez. */
export type SansGrubu = 0 | 1 | 2 | -1;

export function sansGrubu(sira: number, sonTaban: number | null, yillar: YilVerisi[] = []): SansGrubu {
  if (!(sira > 0) || sonTaban === null || !(sonTaban > 0)) return -1;
  if (sira <= sonTaban) {
    const hepIyi = yillar.every((y) => y.tabanSira === null || !(y.tabanSira > 0) || sira <= y.tabanSira);
    return sira <= sonTaban * (1 - RAHAT_PAY) && hepIyi ? 0 : 1;
  }
  if (sira <= sonTaban * (1 + ZOR_PAY)) return 2;
  return -1;
}
