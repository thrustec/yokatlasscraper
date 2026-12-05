import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import { girisHataMetni } from '../../api/oturum';
import { useOturum } from '../../auth/OturumContext';
import { t } from '../../i18n';
import { Ikon } from '../../components/Ikon';
import { KartCizimi } from './KartCizimi';

/** /giris: kullanıcı adı + parola. Kayıt yok; hesapları yöneticiler admin panelinden açar. */
export function GirisSayfasi() {
  const { kullanici, giris } = useOturum();
  const yonlendir = useNavigate();
  const konum = useLocation();
  const gelinen = (konum.state as { geri?: string } | null)?.geri;
  const geri = gelinen ?? '/panel';

  const [ad, setAd] = useState('');
  const [parola, setParola] = useState('');
  const [goster, setGoster] = useState(false);
  const [hata, setHata] = useState('');
  const [bekliyor, setBekliyor] = useState(false);
  const adRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    document.title = t('Giriş yap · ÜniRota');
    adRef.current?.focus();
    return () => {
      document.title = 'ÜniRota';
    };
  }, []);

  if (kullanici) return <Navigate to={geri} replace />;

  async function gonder(e: FormEvent) {
    e.preventDefault();
    if (!ad.trim() || !parola) {
      setHata(t('Kullanıcı adını ve parolayı yaz.'));
      return;
    }
    setHata('');
    setBekliyor(true);
    try {
      await giris(ad, parola);
      yonlendir(geri, { replace: true });
    } catch (err) {
      setHata(girisHataMetni(err));
      setParola('');
    } finally {
      setBekliyor(false);
    }
  }

  return (
    <main className="giris">
      <div className="giris-kutu">
        <div className="giris-sanat" aria-hidden="true">
          <KartCizimi />
          <p className="giris-el">{t('Ayrıntılı analizler burada!')}</p>
        </div>

        <form className="giris-form" onSubmit={gonder} noValidate>
          <h1>{t('Giriş yap')}</h1>
          <p className="giris-alt">{t('Trendler, karşılaştırmalar ve şehir profilleri giriş yapınca açılır.')}</p>

          <div className="f">
            <label htmlFor="g-ad">{t('Kullanıcı adı')}</label>
            <input
              ref={adRef}
              id="g-ad"
              className="inp"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              value={ad}
              onChange={(e) => setAd(e.target.value)}
              aria-invalid={!!hata}
              aria-describedby={hata ? 'g-hata' : undefined}
            />
          </div>

          <div className="f">
            <label htmlFor="g-parola">{t('Parola')}</label>
            <div className="giris-parola">
              <input
                id="g-parola"
                className="inp"
                type={goster ? 'text' : 'password'}
                autoComplete="current-password"
                value={parola}
                onChange={(e) => setParola(e.target.value)}
                aria-invalid={!!hata}
                aria-describedby={hata ? 'g-hata' : undefined}
              />
              <button
                type="button"
                className="giris-goz"
                onClick={() => setGoster(!goster)}
                aria-pressed={goster}
                aria-label={goster ? t('Parolayı gizle') : t('Parolayı göster')}
                title={goster ? t('Parolayı gizle') : t('Parolayı göster')}
              >
                <Ikon ad={goster ? 'gozKapali' : 'goz'} />
              </button>
            </div>
          </div>

          <div className="giris-hata" id="g-hata" role="alert" hidden={!hata}>
            {hata}
          </div>

          <button className="btn pri giris-dugme" type="submit" disabled={bekliyor}>
            {bekliyor ? t('Kontrol ediliyor…') : t('Giriş yap')}
            {!bekliyor && <Ikon ad="kilit" />}
          </button>

          <p className="giris-not">{t('Hesabın yok mu? Hesapları ÜniRota ekibi açıyor.')}</p>

          {/* Giriş ekranına bir sayfadan geldiysen oraya, yoksa ana sayfaya dön. */}
          <Link
            className="giris-geri"
            to={gelinen ?? '/'}
            onClick={(e) => {
              if (!gelinen) return;
              // Geçmişte bir önceki sayfa varsa oraya dön (geçmişe yeni kayıt eklemeden); yoksa ana sayfaya.
              e.preventDefault();
              if ((window.history.state?.idx ?? 0) > 0) yonlendir(-1);
              else yonlendir('/', { replace: true });
            }}
          >
            {gelinen ? t('← Geri dön') : t('← Ana sayfaya dön')}
          </Link>
        </form>
      </div>
    </main>
  );
}
