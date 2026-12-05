import { Navigate, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router';
import { useOturum } from '../../auth/OturumContext';
import { Ikon } from '../../components/Ikon';
import { SiteBasligi } from '../../components/SiteBasligi';
import { t } from '../../i18n';
import { BolumTrendPanosu } from './BolumTrendPanosu';
import { UniversiteKarnesi } from './UniversiteKarnesi';
import { FirsatBulucu } from './FirsatBulucu';
import { GenelBakis } from './GenelBakis';
import { IlPanosu } from './IlPanosu';
import { PANOLAR } from './panolar';
import { IstihdamPanosu } from './IstihdamPanosu';
import { TalepPanosu } from './TalepPanosu';

/** /panel/* — giriş yapan kullanıcının analiz paneli. Menü solda, seçili pano sağda. */
export function PanelSayfasi() {
  const { kullanici, cikis } = useOturum();
  const yonlendir = useNavigate();

  return (
    <>
      <SiteBasligi />
      <main className="panel">
        <aside className="panel-yan" aria-label={t('Panel menüsü')}>
          <p className="panel-kim">
            <span className="panel-avatar" aria-hidden="true">
              {kullanici?.username.slice(0, 1).toLocaleUpperCase('tr-TR')}
            </span>
            <span>
              <b>{kullanici?.username}</b>
              <small>{t('Giriş yapıldı')}</small>
            </span>
          </p>
          <nav className="panel-menu">
            <NavLink to="/panel" end>
              <Ikon ad="ev" /> {t('Genel bakış')}
            </NavLink>
            {PANOLAR.map((p) => (
              <NavLink key={p.yol} to={`/panel/${p.yol}`}>
                <Ikon ad={p.ikon} /> {t(p.ad)}
              </NavLink>
            ))}
          </nav>
          <button
            type="button"
            className="panel-cikis"
            onClick={async () => {
              await cikis();
              yonlendir('/', { replace: true });
            }}
          >
            <Ikon ad="cikis" /> {t('Çıkış yap')}
          </button>
        </aside>

        <section className="panel-icerik" aria-labelledby="pano-baslik">
          <Routes>
            <Route index element={<GenelBakis />} />
            <Route path="talep" element={<TalepPanosu />} />
            <Route path="bolum-trend" element={<BolumTrendPanosu />} />
            <Route path="universite-karnesi" element={<UniversiteKarnesi />} />
            <Route path="firsat" element={<FirsatBulucu />} />
            <Route path="istihdam" element={<IstihdamPanosu />} />
            <Route path="universite-karsilastir" element={<KarsilastirYonlendir yol="/karsilastir" />} />
            <Route path="karsilastir" element={<KarsilastirYonlendir yol="/karsilastir/programlar" />} />
            <Route path="burs" element={<KarsilastirYonlendir yol="/karsilastir/burs" />} />
            <Route path="il" element={<IlPanosu />} />
            <Route path="*" element={<Navigate to="/panel" replace />} />
          </Routes>
        </section>
      </main>
    </>
  );
}

/** Karşılaştırmalar artık herkese açık /karsilastir sayfalarında; eski panel adresleri oraya gider. */
function KarsilastirYonlendir({ yol }: { yol: string }) {
  const { search } = useLocation();
  return <Navigate to={`${yol}${search}`} replace />;
}
