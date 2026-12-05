import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { bolumleriGetir } from '../api/katalog';
import { useVeri } from '../data/useVeri';
import { DIL, sayi, t, isim } from '../i18n';
import { SecimKutusu, type Secenek } from './SecimKutusu';

/**
 * Ana sayfadaki "Ne okumak istersin?" bölümünün arama kutusu: bir bölüm seç, yanındaki düğmeyle o bölümün sayfasına git.
 * Seçim yoksa düğme bütün bölümleri açar. (Ana sayfa eski koddan geldiği için AnaSayfa.tsx bunu yerine portal ile koyar.)
 */
export function BolumArama() {
  const { veri } = useVeri(bolumleriGetir, []);
  const [secili, setSecili] = useState('');
  const yonlendir = useNavigate();
  const secenekler: Secenek[] = useMemo(
    () =>
      (veri ?? [])
        .map((b) => ({ deger: b.slug, ad: isim(b.ad), ek: t('{n} okul', { n: sayi(b.universiteSayisi) }) }))
        .sort((a, b) => a.ad.localeCompare(b.ad, DIL === 'en' ? 'en' : 'tr')),
    [veri],
  );
  return (
    <form
      className="bara"
      role="search"
      aria-label={t('Bölüm ara')}
      onSubmit={(e) => {
        e.preventDefault();
        yonlendir(secili ? `/bolum/${secili}` : '/bolumler');
      }}
    >
      <span className="bara-ikon" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round">
          <circle cx="10.5" cy="10.5" r="6.5" />
          <path d="M15.5 15.5L21 21" />
        </svg>
      </span>
      <SecimKutusu id="ana-bolum-ara" secenekler={secenekler} deger={secili} onSec={(slug) => {
          setSecili(slug);
          // Sağdaki bölüm paneli seçilen bölümü göstersin (eski ana sayfa kodu bu olayı dinler).
          const b = (veri ?? []).find((x) => x.slug === slug);
          if (b) dispatchEvent(new CustomEvent('unirota:bolum', { detail: { ad: b.ad, slug: b.slug } }));
        }} yerTutucu={t('Bölüm ara: Hukuk, Psikoloji, Mimarlık…')} />
      <button className="btn pri" type="submit">
        {secili ? t('Bölüm hakkında ayrıntılı bilgi') : t('Bütün bölümler')} <span aria-hidden="true">→</span>
      </button>
    </form>
  );
}
