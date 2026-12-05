import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router';
import { useOturum } from '../auth/OturumContext';
import { DIL, dilDegistir, t } from '../i18n';
import { koyuMu, temayiDegistir } from '../tema';
import { Ikon } from './Ikon';
import { ANALIZ_MENUSU, kilitSvg } from '../data/analizler';
import { Logo } from './Logo';

/**
 * Ana sayfa dışındaki sayfaların üst menüsü. Görünüşü ana sayfadakiyle aynıdır
 * (aynı .nav sınıfları); ana sayfanın menüsü homeMarkup.html içinde.
 */
export function SiteBasligi() {
  const { kullanici } = useOturum();
  const [koyu, setKoyu] = useState(koyuMu);
  const [menu, setMenu] = useState(false);
  const konum = useLocation();

  // Sayfa değişince ya da Esc'ye basınca telefon menüsü kapansın.
  useEffect(() => {
    setMenu(false);
  }, [konum.pathname, konum.search, konum.hash]);
  useEffect(() => {
    if (!menu) return;
    const tus = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenu(false);
    };
    addEventListener('keydown', tus);
    return () => removeEventListener('keydown', tus);
  }, [menu]);

  useEffect(() => {
    const guncelle = () => setKoyu(koyuMu());
    addEventListener('unirota:tema', guncelle);
    const mq = matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', guncelle);
    return () => {
      removeEventListener('unirota:tema', guncelle);
      mq.removeEventListener('change', guncelle);
    };
  }, []);

  return (
    <header className="nav">
      <Link className="brand" to="/" aria-label={t('ÜniRota, ana sayfa')}>
        <Logo />
        ÜniRota
      </Link>
      <nav className="links" aria-label={t('Site bölümleri')}>
        <Baglantilar acilir />
      </nav>
      <div className="tools">
        {kullanici ? (
          <NavLink className="gir" to="/panel" title={t('Analiz paneli')}>
            <Ikon ad="grafik" />
            <span>{t('Panelim')}</span>
          </NavLink>
        ) : (
          <NavLink className="gir" to="/giris" title={t('Giriş yap')}>
            <Ikon ad="kisi" />
            <span>{t('Giriş')}</span>
          </NavLink>
        )}
        <DilDugmesi />
        <button
          type="button"
          aria-label={koyu ? t('Gün batımı görünümüne geç') : t('Gece görünümüne geç')}
          title={t('Gün batımı / gece')}
          onClick={() => {
            temayiDegistir();
            setKoyu(koyuMu());
          }}
        >
          <Ikon ad={koyu ? 'gunes' : 'ay'} />
        </button>
        <button
          type="button"
          className="menu-dugme"
          aria-expanded={menu}
          aria-controls="mobil-menu"
          aria-label={t('Menü')}
          title={t('Menü')}
          onClick={() => setMenu((m) => !m)}
        >
          <Ikon ad={menu ? 'kapat' : 'menu'} />
        </button>
      </div>
      <nav id="mobil-menu" className="mobil-menu" aria-label={t('Menü')} hidden={!menu}>
        <Baglantilar />
      </nav>
    </header>
  );
}

/** Üst menünün bağlantıları; geniş ekranda satırda, telefonda açılır menüde. */
function Baglantilar({ acilir = false }: { acilir?: boolean }) {
  return (
    <>
      <Link to="/#harita">{t('Harita')}</Link>
      <NavLink to="/ara">{t('Ara')}</NavLink>
      <NavLink to="/universiteler">{t('Üniversiteler')}</NavLink>
      <NavLink to="/bolumler">{t('Bölümler')}</NavLink>
      <NavLink to="/karsilastir">{t('Karşılaştır')}</NavLink>
      {acilir ? (
        <div className="acilir">
          <Link to="/#panolar" aria-haspopup="true">
            {t('Analizler')} <span aria-hidden="true">▾</span>
          </Link>
          <AnalizListesi />
        </div>
      ) : (
        <Link to="/#panolar">{t('Analizler')}</Link>
      )}
      <NavLink className="cta" to="/sira">
        {t('Sıramla bak')}
      </NavLink>
    </>
  );
}

/** "Analizler"in üstüne gelince (ya da klavyeyle odaklanınca) açılan liste. Herkese açıklar üstte; giriş isteyenlerde sağda kilit, giriş yapınca kilit açılır. */
function AnalizListesi() {
  const { kullanici } = useOturum();
  return (
    <div className="acilir-liste">
      {ANALIZ_MENUSU().map((a) => (
        <Link key={a.k} to={a.yol}>
          <span className="acilir-metin">
            <b>{t(a.ad)}</b>
            <small>{t(a.aciklama)}</small>
          </span>
          {a.giris && (
            <span
              className={`acilir-kilit${kullanici ? ' acik' : ''}`}
              title={kullanici ? t('Giriş yaptın') : t('Giriş ister')}
              dangerouslySetInnerHTML={{ __html: kilitSvg(!!kullanici) }}
            />
          )}
        </Link>
      ))}
    </div>
  );
}

/** TR ⇄ EN. Düğmede geçilecek dilin kısaltması yazar; etiket o dilin kendi adıdır. */
export function DilDugmesi() {
  const hedef = DIL === 'en' ? 'tr' : 'en';
  const ad = hedef === 'en' ? 'English' : 'Türkçe';
  return (
    <button type="button" className="dil" lang={hedef} aria-label={ad} title={ad} onClick={() => dilDegistir(hedef)}>
      {hedef.toUpperCase()}
    </button>
  );
}
