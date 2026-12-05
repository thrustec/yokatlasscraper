import { useState } from 'react';
import { API_URL, ORNEK_MOD } from '../api/ayarlar';
import { t } from '../i18n';

/**
 * Üniversitenin logosu ya da fotoğrafı (analytics.university_media_*_v1).
 * Backend uçları: GET /api/universities/{id}/logo ve /photo (id = YÖK kaynak üniversite ID'si, sitedeki
 * universiteId ile aynı). Görsel gelmezse (uç henüz yok, 404, örnek mod) hiçbir şey çizilmez ve sayfanın
 * kendi çizimi (kampüs resmi) görünür kalır. Görsel yalnız <img> ile gösterilir: SVG logolardaki betikler
 * <img> içinde çalışmaz; HTML'e gömülmez.
 */
export function UniGorsel({ id, tur, ad, className, liste = false }: { id: number; tur: 'logo' | 'foto'; ad: string; className?: string; liste?: boolean }) {
  const [durum, setDurum] = useState<'bekliyor' | 'hazir' | 'yok'>('bekliyor');
  if (ORNEK_MOD || durum === 'yok') return null;
  return (
    <img
      className={`uni-gorsel ${tur}${durum === 'hazir' ? ' hazir' : ''}${className ? ` ${className}` : ''}`}
      src={`${API_URL}/api/universities/${id}/${tur === 'logo' ? 'logo' : 'photo'}`}
      alt={tur === 'logo' ? t('{ad} logosu', { ad }) : t('{ad} kampüsünden bir fotoğraf', { ad })}
      loading={liste ? "lazy" : "eager"}
      decoding="async"
      onLoad={() => setDurum('hazir')}
      onError={() => setDurum('yok')}
    />
  );
}
