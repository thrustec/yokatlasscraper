import type { PuanTuru } from './tipler';

/** Puan türlerinin okunur adları (t() ile çevrilir). */
// TYT: 2 yıllık önlisans programları (YÖK Atlas'ta hepsi TYT puanıyla öğrenci alır)
export const PT_ADI: Record<PuanTuru, string> = { SAY: 'SAY', EA: 'EA', SÖZ: 'SÖZ', DİL: 'DİL', TYT: 'TYT' };
export const PUAN_TURLERI = Object.keys(PT_ADI) as PuanTuru[];

/** Verideki yıllar (eskiden yeniye). */
export const YILLAR = [2023, 2024, 2025, 2026];
