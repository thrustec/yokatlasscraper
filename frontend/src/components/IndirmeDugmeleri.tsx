import { useState } from 'react';
import { Link, useLocation } from 'react-router';
import { useOturum } from '../auth/OturumContext';
import { csvYap, dosyaIndir, xlsxIndir } from '../lib/disaAktar';
import { DIL, t } from '../i18n';
import { Ikon } from './Ikon';

export interface IndirilecekVeri {
  basliklar: string[];
  satirlar: (string | number | null)[][];
  /** JSON için nesne listesi; verilmezse başlık-değer eşlemesi yapılır. */
  json?: unknown;
}

/**
 * CSV, Excel (.xlsx) ve JSON indirme düğmeleri. Veri herkese açık, toplu indirme giriş yapanlara (merve, 17 Kasım).
 * hazirla() düğmeye basılınca çağrılır; geçmiş yılları o an yüklemek gibi ağır işler burada yapılabilir.
 * yilSecenegi verilirse "yıl yıl" kutusu çıkar ve hazirla(true) bütün yıllar için satır üretir.
 */
export function IndirmeDugmeleri({
  ad,
  hazirla,
  yilSecenegi = false,
  sayfaAdi,
}: {
  ad: string;
  hazirla: (yilYil: boolean) => Promise<IndirilecekVeri> | IndirilecekVeri;
  yilSecenegi?: boolean;
  sayfaAdi?: string;
}) {
  const { kullanici } = useOturum();
  const konum = useLocation();
  const [yilYil, setYilYil] = useState(false);
  const [mesgul, setMesgul] = useState('');
  const [hata, setHata] = useState(false);

  if (!kullanici)
    return (
      <Link className="btn alt kucuk disa-giris" to="/giris" state={{ geri: konum.pathname + konum.search }}>
        <Ikon ad="kilit" boyut={18} /> {t('İndirmek için giriş yap')}
      </Link>
    );

  async function indir(bicim: 'csv' | 'xlsx' | 'json') {
    setMesgul(bicim);
    setHata(false);
    try {
      const v = await hazirla(yilYil);
      const dosya = `${ad}${yilYil ? '-yil-yil' : ''}-${new Date().toISOString().slice(0, 10)}`;
      if (bicim === 'json') {
        const nesne = v.json ?? v.satirlar.map((s) => Object.fromEntries(v.basliklar.map((b, i) => [b, s[i]])));
        dosyaIndir(`${dosya}.json`, JSON.stringify(nesne, null, 2), 'application/json');
      } else if (bicim === 'xlsx') await xlsxIndir(`${dosya}.xlsx`, v.basliklar, v.satirlar, sayfaAdi ?? ad);
      else dosyaIndir(`${dosya}.csv`, csvYap(v.basliklar, v.satirlar, DIL === 'en' ? ',' : ';'), 'text/csv;charset=utf-8');
    } catch {
      setHata(true);
    } finally {
      setMesgul('');
    }
  }

  return (
    <div className="disa">
      <span>{t('Dışa aktar')}:</span>
      <button type="button" className="btn alt kucuk" disabled={!!mesgul} onClick={() => indir('xlsx')}>
        <Ikon ad="indir" boyut={18} /> Excel (.xlsx)
      </button>
      <button type="button" className="btn alt kucuk" disabled={!!mesgul} onClick={() => indir('csv')}>
        <Ikon ad="indir" boyut={18} /> CSV
      </button>
      <button type="button" className="btn alt kucuk" disabled={!!mesgul} onClick={() => indir('json')}>
        <Ikon ad="indir" boyut={18} /> JSON
      </button>
      {yilSecenegi && (
        <label className="disa-yil">
          <input type="checkbox" checked={yilYil} onChange={(e) => setYilYil(e.target.checked)} /> {t('Geçmiş yıllar dahil (yıl yıl)')}
        </label>
      )}
      {hata && <span role="alert">{t('İndirilemedi, tekrar dene.')}</span>}
    </div>
  );
}
