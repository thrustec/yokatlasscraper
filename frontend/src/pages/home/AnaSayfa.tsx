import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router';
import { useOturum } from '../../auth/OturumContext';
import { BolumArama } from '../../components/BolumArama';
import { DIL, sayi, t } from '../../i18n';
import markup from './homeMarkup.html?raw';
import { ORNEK_MOD } from '../../api/ayarlar';
import { ilProfilleriGetir, programlariGetir, tumYillariGetir, universiteleriGetir } from '../../api/katalog';
import { gercekVeriyiYerlestir } from '../../data/ornek/uret.js';
import { sahneyiBaslat } from './sahne.js';
import { ANALIZ_MENUSU, kilitSvg } from '../../data/analizler';

// İşaretlemedeki {{Türkçe metin}} parçaları seçili dile çevrilir; {{@...}} parçaları aşağıdaki özel değerlerdir.
const OZEL: Record<string, string> = {
  dil: DIL,
  dilKodu: DIL === 'en' ? 'tr' : 'en',
  dilKisa: DIL === 'en' ? 'TR' : 'EN',
  dilEtiketi: DIL === 'en' ? 'Türkçe' : 'English',
  ornekSira: sayi(85000),
};
// Aynı nesne her çizimde verilsin ki React işaretlemeye bir daha dokunmasın.
const ISARETLEME = {
  __html: markup.replace(/\{\{(@?)([^}]+)\}\}/g, (_m, ozel: string, k: string) => (ozel ? (OZEL[k] ?? '') : t(k))),
};

/**
 * Ana sayfa. Onaylanan Tasarım 4 v4 sayfası olduğu gibi yerleştirilir ve initHome() ile canlanır.
 * Sayfa bir kez kurulur; başka sayfaya geçince silinmez, sadece gizlenir (3B harita yeniden kurulmasın diye).
 * Sayfa içi bağlantılar (#harita, #sira, #uni-3 ...) eskisi gibi adres çubuğundaki # ile çalışır.
 */
export function AnaSayfa({ aktif }: { aktif: boolean }) {
  const kok = useRef<HTMLDivElement>(null);
  const yonlendir = useNavigate();
  const konum = useLocation();
  const { kullanici } = useOturum();
  // "Ne okumak istersin?" bölümündeki React arama kutusunun yeri (işaretlemede #bolumAraYer).
  const [araYeri, setAraYeri] = useState<HTMLElement | null>(null);

  // Menüdeki analiz listesi: herkese açıklar üstte; kilit giriş yapılınca açılır.
  useEffect(() => {
    const menu = kok.current?.querySelector('#analizMenu');
    if (!menu) return;
    menu.innerHTML = ANALIZ_MENUSU()
      .map((a) => {
        const kilit = a.giris
          ? `<span class="acilir-kilit${kullanici ? ' acik' : ''}" title="${kullanici ? t('Giriş yaptın') : t('Giriş ister')}">${kilitSvg(!!kullanici)}</span>`
          : '';
        return `<a href="${a.yol}" data-link><span class="acilir-metin"><b>${t(a.ad)}</b><small>${t(a.aciklama)}</small></span>${kilit}</a>`;
      })
      .join('');
  }, [kullanici]);

  useEffect(() => {
    let iptal = false;
    // Açılış sahnesi ve menüdeki analiz listesi veriye bağlı değil: hemen kurulsun.
    sahneyiBaslat();
    // Haritanın ve animasyonların kodu (three.js) veriyle aynı anda iner; sahne bu sırada görünür kalır.
    const motor = import('./homeLegacy.js');
    (async () => {
      // Dosya / gerçek modda harita, şehir kartları ve öne çıkanlar veritabanı verisiyle kurulur.
      // Veri gelmezse sayfa örnek veriyle açılır ve kendi metinleri "örnek" der.
      if (!ORNEK_MOD) {
        // Gerçek modda ASLA örnek sayı gösterilmez (merve, 2 Ara): veri gelmezse bir kez daha dener, yine gelmezse hata yazar.
        const yukle = async () => {
          const [ps, us, yillar, iller] = await Promise.all([programlariGetir(), universiteleriGetir(), tumYillariGetir(), ilProfilleriGetir().catch(() => [])]);
          return { ps, us, yillar, iller };
        };
        try {
          let v;
          try {
            v = await yukle();
          } catch {
            await new Promise((r) => setTimeout(r, 1500));
            v = await yukle();
          }
          if (iptal) return;
          gercekVeriyiYerlestir(v.ps, v.us, v.yillar, v.iller);
        } catch (e) {
          console.warn('Ana sayfa verisi yüklenemedi.', e);
          const k = kok.current?.querySelector('#stage');
          if (k) k.innerHTML = `<p class="liste-bos" role="alert" style="padding:24px">${t('Veriler şu an yüklenemedi. Sayfayı yenile; sorun sürerse biraz sonra tekrar dene.')}</p>`;
          return;
        }
      }
      const { initHome } = await motor;
      if (iptal) return;
      initHome();
      setAraYeri(kok.current?.querySelector<HTMLElement>('#bolumAraYer') ?? null);
    })();
    return () => {
      iptal = true;
    };
  }, []);

  // İşaretlemedeki data-link bağlantıları (ör. /giris) sayfayı yeniden yüklemeden açılsın.
  useEffect(() => {
    const el = kok.current;
    if (!el) return;
    const tikla = (e: MouseEvent) => {
      const a = (e.target as Element).closest<HTMLAnchorElement>('a[data-link]');
      if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
      e.preventDefault();
      yonlendir(a.getAttribute('href') ?? '/');
    };
    el.addEventListener('click', tikla);
    return () => el.removeEventListener('click', tikla);
  }, [yonlendir]);

  // Telefonda menü düğmesi: bağlantı listesini açar/kapatır; bir bağlantıya basınca ya da Esc ile kapanır.
  useEffect(() => {
    const el = kok.current;
    const dugme = el?.querySelector<HTMLButtonElement>('.menu-dugme');
    const menu = el?.querySelector<HTMLElement>('#mobilMenu');
    if (!dugme || !menu) return;
    const ayarla = (acik: boolean) => {
      menu.hidden = !acik;
      dugme.setAttribute('aria-expanded', String(acik));
    };
    const tikla = () => ayarla(menu.hidden);
    const menudenSec = (e: MouseEvent) => {
      if ((e.target as Element).closest('a')) ayarla(false);
    };
    const tus = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !menu.hidden) {
        ayarla(false);
        dugme.focus();
      }
    };
    dugme.addEventListener('click', tikla);
    menu.addEventListener('click', menudenSec);
    addEventListener('keydown', tus);
    return () => {
      dugme.removeEventListener('click', tikla);
      menu.removeEventListener('click', menudenSec);
      removeEventListener('keydown', tus);
    };
  }, []);

  // Ana sayfa kodu React sayfasına geçmek isteyince (ör. #uni-3 -> /universite/3).
  useEffect(() => {
    const git = (e: Event) => yonlendir((e as CustomEvent<string>).detail, { replace: true });
    addEventListener('unirota:git', git);
    return () => removeEventListener('unirota:git', git);
  }, [yonlendir]);

  // Giriş yapılmışsa menüdeki "Giriş" düğmesi "Panelim" olsun.
  useEffect(() => {
    const a = kok.current?.querySelector<HTMLAnchorElement>('[data-giris]');
    if (!a) return;
    const span = a.querySelector('span');
    a.setAttribute('href', kullanici ? '/panel' : '/giris');
    a.setAttribute('aria-label', kullanici ? t('Analiz paneli') : t('Giriş yap'));
    a.title = kullanici ? t('Analiz paneli') : t('Giriş yap');
    if (span) span.textContent = kullanici ? t('Panelim') : t('Giriş');
  }, [kullanici]);

  // Başka sayfadan "/#harita" gibi bir adresle dönülünce ana sayfanın kendi yönlendirmesini tetikle.
  useEffect(() => {
    if (!aktif) {
      document.body.style.overflow = '';
      return;
    }
    dispatchEvent(new Event('unirota:tema'));
    if (konum.hash && window.location.hash !== konum.hash) {
      window.location.hash = konum.hash;
    } else {
      dispatchEvent(new HashChangeEvent('hashchange'));
      if (!konum.hash) window.scrollTo(0, 0);
    }
  }, [aktif, konum.hash]);

  return (
    <>
      <div ref={kok} hidden={!aktif} dangerouslySetInnerHTML={ISARETLEME} />
      {araYeri && createPortal(<BolumArama />, araYeri)}
    </>
  );
}
