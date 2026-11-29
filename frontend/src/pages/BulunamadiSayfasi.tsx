import { Link } from 'react-router';
import { SiteBasligi } from '../components/SiteBasligi';
import { t } from '../i18n';

export function BulunamadiSayfasi() {
  return (
    <>
      <SiteBasligi />
      <main className="bulunamadi">
        <svg viewBox="0 0 200 120" width="220" aria-hidden="true">
          <path d="M20 100C60 110 80 40 120 60S170 30 180 20" fill="none" stroke="var(--blue)" strokeWidth="3" strokeDasharray="2 10" strokeLinecap="round" />
          <g transform="translate(176 22) rotate(-30)">
            <path d="M-24 -11L22 0L-24 11L-14 0Z" fill="var(--plane)" stroke="var(--line)" />
            <path d="M-14 0L22 0L-18 7Z" fill="var(--plane-2)" />
          </g>
        </svg>
        <h1>{t('Bu sayfa uçup gitmiş.')}</h1>
        <p>{t('Aradığın adres bulunamadı.')}</p>
        <Link className="btn pri" to="/">
          {t('Ana sayfaya dön')}
        </Link>
      </main>
    </>
  );
}
