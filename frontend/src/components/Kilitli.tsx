import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router';
import { useOturum } from '../auth/OturumContext';
import { t } from '../i18n';
import { Ikon } from './Ikon';

/**
 * Giriş isteyen bölüm. Giriş yapılmışsa içeriği gösterir; yapılmamışsa bulanık bir taslak,
 * kilit simgesi ve "Giriş yap" düğmesi gösterir. Giriş yapınca kullanıcı aynı sayfaya döner.
 *
 * Not: Bu yalnız görünüşü saklar. Verinin gerçekten korunması backend'in işi (giriş isteyen uçlar 401 döner).
 */
export function Kilitli({ baslik, aciklama, children }: { baslik: string; aciklama: string; children: ReactNode }) {
  const { kullanici } = useOturum();
  const konum = useLocation();
  if (kullanici) return <>{children}</>;
  return (
    <section className="kilitli" aria-label={baslik}>
      <div className="kilitli-taslak" aria-hidden="true">
        <span style={{ height: '62%' }} />
        <span style={{ height: '78%' }} />
        <span style={{ height: '48%' }} />
        <span style={{ height: '88%' }} />
        <span style={{ height: '70%' }} />
        <span style={{ height: '56%' }} />
      </div>
      <div className="kilitli-on">
        <span className="kilitli-ikon">
          <Ikon ad="kilit" boyut={26} />
        </span>
        <h3>{baslik}</h3>
        <p>{aciklama}</p>
        <Link className="btn pri" to="/giris" state={{ geri: konum.pathname + konum.search }}>
          {t('Giriş yap')}
        </Link>
      </div>
    </section>
  );
}
