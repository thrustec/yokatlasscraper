import { lazy, Suspense, useEffect, useState } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router';
import { GirisGerekli } from './auth/GirisGerekli';
import { SayfaYukleniyor } from './components/Durum';
// Ana sayfanın kendisi (sahne ve yazılar) hemen gelir; ağır 3B harita kodu AnaSayfa içinde ayrıca iner.
import { AnaSayfa } from './pages/home/AnaSayfa';

// Her sayfanın kodu ayrı bir dosyada, yalnız o sayfa açılınca iner. Böylece örneğin bir program sayfası
// açılırken panolardaki grafik kodu (ECharts) ya da başka sayfaların kodu indirilmez.
const AramaSayfasi = lazy(() => import('./pages/ara/AramaSayfasi').then((m) => ({ default: m.AramaSayfasi })));
const BolumSayfasi = lazy(() => import('./pages/bolum/BolumSayfasi').then((m) => ({ default: m.BolumSayfasi })));
const BolumlerSayfasi = lazy(() => import('./pages/bolumler/BolumlerSayfasi').then((m) => ({ default: m.BolumlerSayfasi })));
const BulunamadiSayfasi = lazy(() => import('./pages/BulunamadiSayfasi').then((m) => ({ default: m.BulunamadiSayfasi })));
const GirisSayfasi = lazy(() => import('./pages/giris/GirisSayfasi').then((m) => ({ default: m.GirisSayfasi })));
import { KaydirmaYoneticisi } from './components/KaydirmaYoneticisi';
const KarsilastirSayfasi = lazy(() => import('./pages/karsilastir/KarsilastirSayfasi').then((m) => ({ default: m.KarsilastirSayfasi })));
const PanelSayfasi = lazy(() => import('./pages/panel/PanelSayfasi').then((m) => ({ default: m.PanelSayfasi })));
const YeniProgramlarSayfasi = lazy(() => import('./pages/yeni/YeniProgramlarSayfasi').then((m) => ({ default: m.YeniProgramlarSayfasi })));
const TabanSiralarSayfasi = lazy(() => import('./pages/trend/TabanSiralarSayfasi').then((m) => ({ default: m.TabanSiralarSayfasi })));
const SiraSayfasi = lazy(() => import('./pages/sira/SiraSayfasi').then((m) => ({ default: m.SiraSayfasi })));
const ProgramSayfasi = lazy(() => import('./pages/program/ProgramSayfasi').then((m) => ({ default: m.ProgramSayfasi })));
const UniversiteSayfasi = lazy(() => import('./pages/universite/UniversiteSayfasi').then((m) => ({ default: m.UniversiteSayfasi })));
const UniversitelerSayfasi = lazy(() => import('./pages/universiteler/UniversitelerSayfasi').then((m) => ({ default: m.UniversitelerSayfasi })));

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
 *   /taban-siralar       dört yılın taban sırası ve kontenjanı (herkese açık)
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
      <KaydirmaYoneticisi />
      {anaSayfaKuruldu && <AnaSayfa aktif={anaSayfada} />}
      <Suspense fallback={anaSayfada ? null : <SayfaYukleniyor />}>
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
          <Route path="/yeni-programlar" element={<YeniProgramlarSayfasi />} />
          <Route path="/taban-siralar" element={<TabanSiralarSayfasi />} />
          <Route path="/panel/trend" element={<Yonlendir yol="/taban-siralar" />} />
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
      </Suspense>
    </>
  );
}

/** Adres çubuğundaki seçimleri (?p=, ?u=) koruyarak başka sayfaya yönlendirir. */
function Yonlendir({ yol }: { yol: string }) {
  const { search } = useLocation();
  return <Navigate to={`${yol}${search}`} replace />;
}
