import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { cikisYap, girisYap, oturumuGetir, type Kullanici } from '../api/oturum';

interface OturumDegeri {
  /** undefined: henüz kontrol ediliyor; null: giriş yapılmamış */
  kullanici: Kullanici | null | undefined;
  giris: (username: string, password: string) => Promise<Kullanici>;
  cikis: () => Promise<void>;
}

const OturumBaglami = createContext<OturumDegeri | null>(null);

export function OturumSaglayici({ children }: { children: ReactNode }) {
  const [kullanici, setKullanici] = useState<Kullanici | null | undefined>(undefined);

  useEffect(() => {
    let iptal = false;
    oturumuGetir()
      .then((k) => !iptal && setKullanici(k))
      .catch(() => !iptal && setKullanici(null));
    return () => {
      iptal = true;
    };
  }, []);

  const giris = useCallback(async (u: string, p: string) => {
    const k = await girisYap(u, p);
    setKullanici(k);
    return k;
  }, []);

  const cikis = useCallback(async () => {
    await cikisYap();
    setKullanici(null);
  }, []);

  const deger = useMemo(() => ({ kullanici, giris, cikis }), [kullanici, giris, cikis]);
  return <OturumBaglami.Provider value={deger}>{children}</OturumBaglami.Provider>;
}

export function useOturum(): OturumDegeri {
  const d = useContext(OturumBaglami);
  if (!d) throw new Error('useOturum, OturumSaglayici içinde kullanılmalı.');
  return d;
}
