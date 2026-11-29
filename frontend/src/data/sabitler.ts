import type { PuanTuru } from './tipler';

/** Puan türlerinin okunur adları (t() ile çevrilir). */
export const PT_ADI: Record<PuanTuru, string> = { SAY: 'Sayısal', EA: 'Eşit ağırlık', SÖZ: 'Sözel', DİL: 'Yabancı dil' };
export const PUAN_TURLERI = Object.keys(PT_ADI) as PuanTuru[];

/** Verideki yıllar (eskiden yeniye). */
export const YILLAR = [2023, 2024, 2025, 2026];
