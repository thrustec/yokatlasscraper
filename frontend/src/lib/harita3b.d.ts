/** Ana sayfanın harita motoru (bkz. harita3b.js). */
export interface HaritaVerisi {
  vals: Record<number, number>;
  hk?: 'minmax' | ((v: number) => number);
  lab?: (v: number) => string;
  top?: number;
  bld?: ((u: { id: number }) => boolean) | null;
  home?: number;
  arcs?: boolean;
}
export interface Harita {
  setData(d: HaritaVerisi): void;
  retheme(): void;
  unfocus(): void;
  webgl: boolean;
}
export const MAPS: {
  create(
    stage: HTMLElement,
    o: { mini?: boolean; ambient?: boolean; flat?: boolean; label?: string; tip?: (p: number) => string; onPick?: (p: number) => void; onUni?: (id: number, el: Element) => void },
  ): Harita;
  GL: boolean;
};
