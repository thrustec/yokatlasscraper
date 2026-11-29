import { useEffect, useState } from 'react';

export interface VeriDurumu<T> {
  veri: T | undefined;
  hata: unknown;
  yukleniyor: boolean;
}

/** Bir veri isteğini çalıştırır; bağımlılıklar değişince yeniden ister, eski yanıtı yok sayar. */
export function useVeri<T>(getir: () => Promise<T>, bagimliliklar: unknown[]): VeriDurumu<T> {
  const [durum, setDurum] = useState<VeriDurumu<T>>({ veri: undefined, hata: null, yukleniyor: true });
  useEffect(() => {
    let iptal = false;
    setDurum((d) => ({ ...d, yukleniyor: true, hata: null }));
    getir().then(
      (veri) => !iptal && setDurum({ veri, hata: null, yukleniyor: false }),
      (hata) => !iptal && setDurum({ veri: undefined, hata, yukleniyor: false }),
    );
    return () => {
      iptal = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, bagimliliklar);
  return durum;
}
