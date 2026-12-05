/** uret.js için tipler. Alan adları kısa tutuldu çünkü Tasarım 4 kodu bu adları kullanıyor. */
export type PuanTuru = 'SAY' | 'EA' | 'SÖZ' | 'DİL' | 'TYT';

export interface Il {
  /** İl adı */ n: string;
  /** Plaka kodu */ p: number;
  /** Sadeleştirilmiş sınır çokgenleri: [boylam, enlem, boylam, enlem, ...] */ g: number[][];
}

export interface Universite {
  id: number;
  /** İlin plaka kodu */ p: number;
  name: string;
  short: string;
  tur: 'Devlet' | 'Vakıf';
  /** Vakıf mı */ v: boolean;
  lat: number;
  lon: number;
  /** Örnek veride kullanılan prestij katsayısı */ pre: number;
  /** Gerçek modda: veritabanındaki üniversite id'si */ rid?: number;
  /** Gerçek modda: konum il merkezine göre yaklaşık mı (koordinat veritabanında yok) */ yaklasik?: boolean;
  /** Gerçek modda: bütün programlarının kontenjanı ve program sayısı */ kont?: number;
  prog?: number;
  bos?: number;
  bolum?: Set<string>;
  /** Gerçek modda: yayın sayısı (OpenAlex) */ pub?: number;
}

export interface Program {
  id: number;
  /** Plaka */ p: number;
  /** Üniversite id */ u: number;
  /** Program adı */ n: string;
  /** Puan türü */ t: PuanTuru;
  /** Vakıf mı */ v: boolean;
  /** Taban başarı sırası (bu yıl) */ tb: number;
  /** Kontenjan */ k: number;
  /** Gerçek modda: veritabanındaki program id'si */ rid?: number;
  /** Gerçek modda: bu yıl yerleşen ve ücret (TL, yalnız ücretli programlar) */ y?: number;
  f?: number | null;
}

export interface IlOzeti {
  p: number;
  n: string;
  uni: number;
  nProg: number;
  /** İl merkezi [enlem, boylam] */ c: [number, number];
  /** Gerçek modda: ildeki bütün programların kontenjanı ve boş kalan yer */ kont?: number;
  bos?: number;
}

export const GEO: Il[];
export const NAME: Record<number, string>;
export const ILM: Record<number, [number, number]>;
export const SHORT: Record<string, string>;
export function shortOf(name: string): string;
export const POP: Record<number, number>;
export const TYPES: Record<PuanTuru, [number, number]>;
export const PN: Record<PuanTuru, string[]>;
export const UNIS: Universite[];
export const PROGS: Program[];
export const P: Record<number, IlOzeti>;
export const ALL: IlOzeti[];
export const T: { unis: number; prog: number };
/** Son dört yılın taban sıraları (eskiden yeniye). Örnek modda uydurma, gerçek modda veri yoksa null. */
export function hist(pr: Program): [number | null, number | null, number | null, number | null];
/** Ana sayfanın verisi örnek mi gerçek mi; gerçekse son yıl. */
export const KAYNAK: {
  gercek: boolean;
  sonYil: number;
  /** Bu yıl boş kalan toplam yer ve en çok boş kalan 5 program: [bölüm, üniversite, boş] */
  bosToplam: number;
  bosEnCok: [string, string, number][];
  /** Gerçek il profili (plaka -> genç nüfus, yıllık kira artışı %, yayın); dış veri yoksa null */
  il: Record<number, { genc: number; kira: number; yayin: number }> | null;
};
/** Gerçek modda UNIS, PROGS, P, ALL ve T'yi veritabanı verisiyle doldurur (initHome'dan önce). */
export function gercekVeriyiYerlestir(
  ps: import('../tipler').ProgramOzet[],
  us: import('../tipler').UniversiteOzet[],
  yillar: Map<number, import('../tipler').YilVerisi[]>,
  iller?: import('../tipler').IlProfili[],
): void;
export function rng(seed: number): () => number;
export function km(a: [number, number], b: [number, number]): number;
export function toRad(d: number): number;
