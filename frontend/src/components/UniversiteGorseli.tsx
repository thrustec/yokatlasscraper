import { useState } from 'react';
import { API_URL, DOSYA_MOD, ORNEK_MOD } from '../api/ayarlar';
import type { UniversiteOzet } from '../data/tipler';
import { t } from '../i18n';
import { kampusSvg } from '../lib/kampus';

interface Props {
  u: Pick<UniversiteOzet, 'id' | 'ad' | 'kisa'>;
  tur: 'logo' | 'photo';
}

export function UniversiteGorseli({ u, tur }: Props) {
  const [durum, setDurum] = useState<'bekliyor' | 'hazir' | 'hata'>('bekliyor');
  const apiKullan = !ORNEK_MOD && !DOSYA_MOD && Number.isSafeInteger(u.id) && u.id > 0;

  return (
    <>
      {durum !== 'hazir' && (
        <span
          className="uni-gorsel-cizim"
          aria-hidden="true"
          dangerouslySetInnerHTML={{ __html: kampusSvg({ id: u.id, short: u.kisa }, true) }}
        />
      )}
      {apiKullan && durum !== 'hata' && (
        <img
          className="uni-gorsel"
          data-yuklendi={durum === 'hazir'}
          src={`${API_URL}/api/universities/${u.id}/${tur}`}
          alt={tur === 'photo' ? t('{ad} kampüs fotoğrafı', { ad: u.ad }) : ''}
          aria-hidden={durum !== 'hazir'}
          loading={tur === 'logo' ? 'lazy' : undefined}
          decoding="async"
          onLoad={() => setDurum('hazir')}
          onError={() => setDurum('hata')}
        />
      )}
    </>
  );
}
