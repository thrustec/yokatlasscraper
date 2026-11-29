/*
 * Temaya uygun, içinde arama yapılabilen açılır liste (tarayıcının kendi listesi yerine).
 * Tek seçim: deger + onSec. Çoklu seçim için sayfa seçilenleri ayrıca gösterir, kutu her seçimde boşalır.
 * Klavye: ↑ ↓ ile gez, Enter ile seç, Esc ile kapat. ARIA combobox / listbox deseni.
 */
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { t } from '../i18n';
import { sade } from '../lib/metin';

export interface Secenek {
  deger: string;
  ad: string;
  /** sağda küçük yazı (ör. program sayısı) */
  ek?: string;
}

export function SecimKutusu({
  id,
  secenekler,
  deger,
  onSec,
  yerTutucu,
  bosAd,
  temizlenir = true,
  gizle,
}: {
  id: string;
  secenekler: Secenek[];
  /** tek seçimde seçili değer; çoklu seçimde '' */
  deger: string;
  onSec: (deger: string) => void;
  yerTutucu: string;
  /** listenin başındaki "hepsi" seçeneğinin adı (yoksa gösterilmez) */
  bosAd?: string;
  temizlenir?: boolean;
  /** listede gösterilmeyecek değerler (ör. zaten seçili şehirler) */
  gizle?: Set<string>;
}) {
  const liste = useId();
  const kok = useRef<HTMLDivElement>(null);
  const girdi = useRef<HTMLInputElement>(null);
  const [acik, setAcik] = useState(false);
  const [yazi, setYazi] = useState('');
  const [isaret, setIsaret] = useState(0);
  const secili = secenekler.find((s) => s.deger === deger);

  const suzulmus = useMemo(() => {
    const k = sade(yazi).split(/\s+/).filter(Boolean);
    const l = secenekler.filter((s) => !gizle?.has(s.deger) && k.every((x) => sade(s.ad).includes(x)));
    return bosAd && !k.length ? [{ deger: '', ad: bosAd }, ...l] : l;
  }, [secenekler, yazi, gizle, bosAd]);

  useEffect(() => setIsaret(0), [yazi, acik]);
  useEffect(() => {
    if (!acik) return;
    const disari = (e: PointerEvent) => {
      if (!kok.current?.contains(e.target as Node)) setAcik(false);
    };
    addEventListener('pointerdown', disari);
    return () => removeEventListener('pointerdown', disari);
  }, [acik]);
  useEffect(() => {
    if (acik) document.getElementById(`${liste}-${isaret}`)?.scrollIntoView({ block: 'nearest' });
  }, [isaret, acik, liste]);

  function sec(s: Secenek) {
    onSec(s.deger);
    setYazi('');
    setAcik(false);
  }

  return (
    <div className={`secim${acik ? ' acik' : ''}`} ref={kok}>
      <input
        id={id}
        ref={girdi}
        className="inp secim-girdi"
        role="combobox"
        aria-expanded={acik}
        aria-controls={liste}
        aria-autocomplete="list"
        aria-activedescendant={acik && suzulmus.length ? `${liste}-${isaret}` : undefined}
        autoComplete="off"
        placeholder={secili && secili.deger ? secili.ad : yerTutucu}
        data-dolu={secili && secili.deger ? '' : undefined}
        value={yazi}
        onChange={(e) => {
          setYazi(e.target.value);
          setAcik(true);
        }}
        onFocus={() => setAcik(true)}
        onClick={() => setAcik(true)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            if (!acik) setAcik(true);
            else setIsaret((i) => Math.min(suzulmus.length - 1, i + 1));
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setIsaret((i) => Math.max(0, i - 1));
          } else if (e.key === 'Enter') {
            if (acik && suzulmus[isaret]) {
              e.preventDefault();
              sec(suzulmus[isaret]);
            }
          } else if (e.key === 'Escape') {
            setAcik(false);
            setYazi('');
          }
        }}
      />
      {temizlenir && secili && secili.deger ? (
        <button type="button" className="secim-temizle" aria-label={t('Seçimi kaldır')} title={t('Seçimi kaldır')} onClick={() => { onSec(''); girdi.current?.focus(); }}>
          ×
        </button>
      ) : (
        <span className="secim-ok" aria-hidden="true" />
      )}
      <ul id={liste} className="secim-liste" role="listbox" hidden={!acik}>
        {suzulmus.length === 0 && <li className="secim-bos">{t('Sonuç yok')}</li>}
        {suzulmus.map((s, i) => (
          <li
            key={s.deger || '_'}
            id={`${liste}-${i}`}
            role="option"
            aria-selected={s.deger === deger}
            className={i === isaret ? 'isaretli' : undefined}
            onPointerEnter={() => setIsaret(i)}
            onPointerDown={(e) => e.preventDefault()}
            onClick={() => sec(s)}
          >
            <span>{s.ad}</span>
            {s.ek && <small>{s.ek}</small>}
          </li>
        ))}
      </ul>
    </div>
  );
}
