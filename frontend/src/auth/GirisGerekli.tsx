import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { t } from '../i18n';
import { useOturum } from './OturumContext';

/** Giriş yapılmamışsa giriş sayfasına gönderir; girişten sonra kullanıcı geldiği sayfaya döner. */
export function GirisGerekli({ children }: { children: ReactNode }) {
  const { kullanici } = useOturum();
  const konum = useLocation();
  if (kullanici === undefined) {
    return (
      <div className="yukleniyor" role="status">
        {t('Yükleniyor…')}
      </div>
    );
  }
  if (!kullanici) return <Navigate to="/giris" replace state={{ geri: konum.pathname + konum.search }} />;
  return <>{children}</>;
}
