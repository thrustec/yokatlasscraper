import { useEffect } from 'react';
import { Navigate, NavLink, Route, Routes } from 'react-router';
import { SiteBasligi } from '../../components/SiteBasligi';
import { t } from '../../i18n';
import { BursPanosu } from '../panel/BursPanosu';
import { KarsilastirPanosu } from '../panel/KarsilastirPanosu';
import { UniversiteKarsilastir } from '../panel/UniversiteKarsilastir';

/**
 * /karsilastir/* — bütün karşılaştırmalar herkese açık (merve, 28 Kasım: yorum yok, yalnız yan yana veri).
 *   /karsilastir              beş üniversiteye kadar, bir bölümde
 *   /karsilastir/programlar   beş programa kadar (aynı okulun burslu ve %50 programı da)
 *   /karsilastir/burs         tam burslu, indirimli ve ücretli programlar
 * Ana sayfadaki iki okullu karttaki "Daha fazla üniversiteyle karşılaştır" düğmesi ilkine gelir.
 * Eski panel adresleri (/panel/karsilastir, /panel/burs, /panel/universite-karsilastir) buraya yönlenir.
 */
export function KarsilastirSayfasi() {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  return (
    <>
      <SiteBasligi />
      <main className="sayfa karsilastir panel-icerik">
        <nav className="ks-sekmeler" aria-label={t('Karşılaştırma türü')}>
          <NavLink to="/karsilastir" end>
            {t('Üniversiteler')}
          </NavLink>
          <NavLink to="/karsilastir/programlar">{t('Programlar')}</NavLink>
          <NavLink to="/karsilastir/burs">{t('Burslu ve ücretli')}</NavLink>
        </nav>
        <Routes>
          <Route index element={<UniversiteKarsilastir />} />
          <Route path="programlar" element={<KarsilastirPanosu />} />
          <Route path="burs" element={<BursPanosu />} />
          <Route path="*" element={<Navigate to="/karsilastir" replace />} />
        </Routes>
      </main>
    </>
  );
}
