import { Link } from 'react-router';
import { t } from '../i18n';
import { SiteBasligi } from './SiteBasligi';

/** Veri gelirken ya da bulunamadığında gösterilen tam sayfa durumları. */
export function SayfaYukleniyor() {
  return (
    <>
      <SiteBasligi />
      <main className="sayfa">
        <div className="iskelet" role="status" aria-label={t('Yükleniyor…')}>
          <span className="i1" />
          <span className="i2" />
          <span className="i3" />
        </div>
      </main>
    </>
  );
}

export function SayfaBulunamadi({ mesaj }: { mesaj: string }) {
  return (
    <>
      <SiteBasligi />
      <main className="sayfa bos-sayfa">
        <h1>{mesaj}</h1>
        <Link className="btn pri" to="/ara">
          {t('Aramaya git')}
        </Link>
      </main>
    </>
  );
}

export function SayfaHatasi() {
  return (
    <>
      <SiteBasligi />
      <main className="sayfa bos-sayfa">
        <h1>{t('Şu an bağlanamıyoruz. Biraz sonra tekrar dene.')}</h1>
        <button className="btn pri" type="button" onClick={() => location.reload()}>
          {t('Tekrar dene')}
        </button>
      </main>
    </>
  );
}
