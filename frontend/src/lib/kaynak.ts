import { ORNEK_MOD } from '../api/ayarlar';
import { t } from '../i18n';

/**
 * Sayfaların altındaki kaynak yazısı. "Sayılar örnektir." yalnız örnek veriyle çalışırken eklenir;
 * gerçek (canlı) veride yalnız henüz örnek olan dış veriler (ornekDis) belirtilir.
 */
export function kaynakYazisi(kaynaklar: string, ornekDis?: string): string {
  if (ORNEK_MOD) return `${t('Kaynak: {k}.', { k: kaynaklar })} ${t('Sayılar örnektir.')}`;
  return ornekDis
    ? `${t('Kaynak: {k}.', { k: kaynaklar })} ${t('{d} verisi şimdilik örnektir.', { d: ornekDis })}`
    : t('Kaynak: {k}.', { k: kaynaklar });
}
