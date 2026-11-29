import { t } from '../i18n';

/** Seçilen şehirler gibi çoklu seçimlerin çipleri; her birinde × ile kaldırma, birden çoksa "Hepsini kaldır". */
export function Secilenler({ etiket, ogeler, cikar, temizle }: { etiket: string; ogeler: { k: string; ad: string }[]; cikar: (k: string) => void; temizle: () => void }) {
  if (!ogeler.length) return null;
  return (
    <ul className="sira-secilenler" aria-label={etiket}>
      {ogeler.map((o) => (
        <li key={o.k}>
          {o.ad}
          <button type="button" aria-label={t('{ad} seçimini kaldır', { ad: o.ad })} onClick={() => cikar(o.k)}>
            ×
          </button>
        </li>
      ))}
      {ogeler.length > 1 && (
        <li className="hepsi">
          <button type="button" onClick={temizle}>
            {t('Hepsini kaldır')}
          </button>
        </li>
      )}
    </ul>
  );
}
