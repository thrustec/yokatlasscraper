import { useEffect, useState } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router';
import { GirisGerekli } from './auth/GirisGerekli';
import { AramaSayfasi } from './pages/ara/AramaSayfasi';
import { BolumSayfasi } from './pages/bolum/BolumSayfasi';
import { BolumlerSayfasi } from './pages/bolumler/BolumlerSayfasi';
import { BulunamadiSayfasi } from './pages/BulunamadiSayfasi';
import { GirisSayfasi } from './pages/giris/GirisSayfasi';
import { KarsilastirSayfasi } from './pages/karsilastir/KarsilastirSayfasi';
import { AnaSayfa } from './pages/home/AnaSayfa';
import { PanelSayfasi } from './pages/panel/PanelSayfasi';
import { SiraSayfasi } from './pages/sira/SiraSayfasi';
import { ProgramSayfasi } from './pages/program/ProgramSayfasi';
import { UniversiteSayfasi } from './pages/universite/UniversiteSayfasi';
import { UniversitelerSayfasi } from './pages/universiteler/UniversitelerSayfasi';

/**
 * Sayfalar:
 *   /         ana sayfa (herkese açık; içinde #harita, #sira, #pano-..., #uni-... bölümleri)
 *   /ara                 arama ve filtreler (herkese açık; girişte ek filtreler ve dışa aktarma)
 *   /universite/:id      üniversite sayfası
 *   /program/:id         program sayfası
 *   /bolumler            bütün bölümler (ara, gruplar, A–Z)
 *   /bolum/:slug         bir bölümün sayfası: harita, okullar, sıralar, TÜİK istihdamı (eğilim girişli)
 *   /karsilastir         beş üniversiteye kadar karşılaştırma (herkese açık)
 *   /karsilastir/programlar, /karsilastir/burs   program ve burs karşılaştırması (herkese açık)
 *   /sira                "Sıram var": sıraya göre Rahat / Sınırda / Zor tahmini (herkese açık)
 *   /giris    giriş
 *   /panel    analiz paneli (giriş gerekir)
 */
export const SON_YOL = 'unirota-son-yol';

export function App() {
  const konum = useLocation();
  const anaSayfada = konum.pathname === '/';
  // Ana sayfa ilk ziyaretten sonra açık kalır (gizlenir), böylece 3B harita her dönüşte yeniden kurulmaz.
  const [anaSayfaKuruldu, setAnaSayfaKuruldu] = useState(anaSayfada);
  if (anaSayfada && !anaSayfaKuruldu) setAnaSayfaKuruldu(true);

  // Dil değişince sayfa yeniden yüklenir; önizlemede (adres çubuğu değişmez) aynı sayfaya dönebilmek için yolu sakla.
  useEffect(() => {
    const sakla = () => {
      try {
        sessionStorage.setItem(SON_YOL, konum.pathname + konum.search + (konum.hash || window.location.hash));
      } catch {
        /* depolama kapalı */
      }
    };
    addEventListener('unirota:dil-oncesi', sakla);
    return () => removeEventListener('unirota:dil-oncesi', sakla);
  }, [konum]);

  return (
    <>
      {anaSayfaKuruldu && <AnaSayfa aktif={anaSayfada} />}
      <Routes>
        <Route path="/" element={null} />
        <Route path="/ara" element={<AramaSayfasi />} />
        <Route path="/universiteler" element={<UniversitelerSayfasi />} />
        <Route path="/universite/:id" element={<UniversiteSayfasi />} />
        <Route path="/bolumler" element={<BolumlerSayfasi />} />
        <Route path="/bolum/:slug" element={<BolumSayfasi />} />
        <Route path="/karsilastir/*" element={<KarsilastirSayfasi />} />
        {/* Eski panel adresleri: karşılaştırmalar artık herkese açık, girişe uğramadan yönlen. */}
        <Route path="/panel/karsilastir" element={<Yonlendir yol="/karsilastir/programlar" />} />
        <Route path="/panel/burs" element={<Yonlendir yol="/karsilastir/burs" />} />
        <Route path="/panel/universite-karsilastir" element={<Yonlendir yol="/karsilastir" />} />
        <Route path="/sira" element={<SiraSayfasi />} />
        <Route path="/program/:id" element={<ProgramSayfasi />} />
        <Route path="/giris" element={<GirisSayfasi />} />
        <Route
          path="/panel/*"
          element={
            <GirisGerekli>
              <PanelSayfasi />
            </GirisGerekli>
          }
        />
        <Route path="*" element={<BulunamadiSayfasi />} />
      </Routes>
    </>
  );
}

/** Adres çubuğundaki seçimleri (?p=, ?u=) koruyarak başka sayfaya yönlendirir. */
function Yonlendir({ yol }: { yol: string }) {
  const { search } = useLocation();
  return <Navigate to={`${yol}${search}`} replace />;
}
