/*
 * Ana sayfadaki 3B Türkiye haritası (src/lib/harita3b.js), React sayfalarında kullanmak için.
 * Harita bir kez kurulur ve sayfadan sayfaya aynı öğe taşınır; böylece her açılışta yeni bir WebGL
 * bağlamı açılmaz (tarayıcıların bağlam sınırı var). Tema değişince renkler yenilenir.
 */
import { useEffect, useRef } from 'react';
import { MAPS, type Harita, type HaritaOdagi, type HaritaVerisi } from '../lib/harita3b.js';

interface Geri {
  tip?: (p: number) => string;
  onPick?: (p: number) => void;
  onUni?: (id: number) => void;
}

let ortak: { stage: HTMLDivElement; harita: Harita; geri: Geri } | null = null;

function haritaAl(kap: HTMLElement, etiket: string) {
  if (!ortak) {
    const stage = document.createElement('div');
    stage.className = 'stage';
    stage.innerHTML = '<div class="labels"></div><div class="tip" hidden></div>';
    kap.appendChild(stage);
    const geri: Geri = {};
    const harita = MAPS.create(stage, {
      ambient: true,
      label: etiket,
      tip: (p) => geri.tip?.(p) ?? '',
      onPick: (p) => geri.onPick?.(p),
      onUni: (id) => geri.onUni?.(id),
    });
    ortak = { stage, harita, geri };
    // Tema değişince (düğme ya da sistem) haritanın renklerini yenile.
    new MutationObserver(() => ortak?.harita.retheme()).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => ortak?.harita.retheme());
  } else if (ortak.stage.parentElement !== kap) {
    kap.appendChild(ortak.stage);
  }
  return ortak;
}

export function Harita3B({
  veri,
  etiket,
  tip,
  onSec,
  onUni,
  odak,
}: {
  veri: HaritaVerisi;
  /** Verilirse harita doğrudan bu şehre yaklaşır (program sayfasındaki küçük harita). */
  odak?: HaritaOdagi;
  etiket: string;
  tip: (p: number) => string;
  onSec?: (p: number) => void;
  onUni?: (id: number) => void;
}) {
  const kap = useRef<HTMLDivElement>(null);
  const son = useRef({ tip, onSec, onUni });
  son.current = { tip, onSec, onUni };

  useEffect(() => {
    const o = haritaAl(kap.current!, etiket);
    o.geri.tip = (p) => son.current.tip(p);
    o.geri.onPick = (p) => son.current.onSec?.(p);
    o.geri.onUni = (id) => son.current.onUni?.(id);
    o.stage.querySelector('canvas,svg')?.setAttribute('aria-label', etiket);
    return () => {
      o.geri.tip = o.geri.onPick = o.geri.onUni = undefined;
    };
  }, [etiket]);

  useEffect(() => {
    const o = haritaAl(kap.current!, etiket);
    o.harita.setData(veri);
    if (odak) o.harita.focus(odak);
    else if (o.harita.focused) o.harita.unfocus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [veri, odak]);

  // Sayfadan çıkınca ortak harita Türkiye görünümüne dönsün; başka sayfa şehirde açılmasın.
  useEffect(() => () => ortak?.harita.unfocus(), []);

  return <div ref={kap} className="harita3b" />;
}
