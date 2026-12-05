import { useEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router';

const ANAHTAR = 'unirota-kaydirma';

function oku(): Record<string, number> {
  try {
    return JSON.parse(sessionStorage.getItem(ANAHTAR) ?? '{}');
  } catch {
    return {};
  }
}
function yaz(k: Record<string, number>) {
  try {
    // En çok 80 konum sakla: oturum uzadıkça şişmesin.
    const anahtarlar = Object.keys(k);
    for (const a of anahtarlar.slice(0, Math.max(0, anahtarlar.length - 80))) delete k[a];
    sessionStorage.setItem(ANAHTAR, JSON.stringify(k));
  } catch {
    /* depolama kapalı */
  }
}

/**
 * Geri/ileri tuşunda kaldığın yere dön, yeni sayfaya gidince başa çık.
 * Sayfalar veriyle sonradan dolduğu için geri dönüşte konuma, sayfa yeterince uzayana kadar (en çok 4 sn) gidilmeye çalışılır;
 * sen kaydırmaya başlarsan denemeler durur.
 */
export function KaydirmaYoneticisi() {
  const konum = useLocation();
  const tip = useNavigationType();
  const anahtar = useRef(konum.key);
  anahtar.current = konum.key;

  // Kaydırma konumunu her sayfa girişi (key) için sakla.
  useEffect(() => {
    let bekliyor = false;
    const kaydet = () => {
      if (bekliyor) return;
      bekliyor = true;
      requestAnimationFrame(() => {
        bekliyor = false;
        const k = oku();
        k[anahtar.current] = Math.round(scrollY);
        yaz(k);
      });
    };
    addEventListener('scroll', kaydet, { passive: true });
    return () => removeEventListener('scroll', kaydet);
  }, []);

  const ilk = useRef(true);
  const oncekiYol = useRef(konum.pathname);
  useEffect(() => {
    const yolDegisti = oncekiYol.current !== konum.pathname;
    oncekiYol.current = konum.pathname;
    if (ilk.current) {
      ilk.current = false;
      return;
    }
    if (tip === 'POP') {
      const hedef = oku()[konum.key];
      if (!hedef) return;
      let bitti = false;
      const dur = () => {
        bitti = true;
      };
      for (const o of ['wheel', 'touchstart', 'keydown', 'mousedown']) addEventListener(o, dur, { passive: true, once: true });
      const baslangic = Date.now();
      let tutan = 0;
      const dene = () => {
        if (bitti) return;
        const yukseklik = document.documentElement.scrollHeight - innerHeight;
        if (yukseklik >= hedef) {
          scrollTo({ top: hedef, behavior: 'instant' });
          if (++tutan > 8) return; // konum ~0,5 sn tutuldu: sayfanın kendi açılış kodları bitti
        } else if (Date.now() - baslangic > 4000) return;
        setTimeout(dene, 60);
      };
      setTimeout(dene, 30);
      return () => {
        bitti = true;
        for (const o of ['wheel', 'touchstart', 'keydown', 'mousedown']) removeEventListener(o, dur);
      };
    }
    // Yeni sayfaya (bağlantıyla) gidilince başa çık. Aynı sayfada yalnız süzgeç/seçim adresi değişiyorsa (?u=..., ?il=...)
    // kaydırma yerinde kalır. Adres "#..." taşıyorsa ilgili bölüme gitmeyi sayfa yapar.
    if (yolDegisti && !konum.hash) scrollTo({ top: 0, behavior: 'instant' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [konum.key]);

  return null;
}
