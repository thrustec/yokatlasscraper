/*
 * ECharts sarmalayıcı. Yalnız kullanılan grafik türleri yüklenir (paket küçük kalsın).
 * ECharts'ın kendisi (grafikMotoru.ts) ilk grafik çizilirken ayrı olarak iner; sayfanın yazıları beklemez.
 * Renkler tema jetonlarından okunur; tema değişince grafik yeniden çizilir.
 */
import type { ECharts, EChartsCoreOption } from 'echarts/core';
import { useEffect, useRef, useState } from 'react';
import type { YilVerisi } from '../data/tipler';
import { t } from '../i18n';
import { siraYokNedeni } from '../lib/sira';

export interface Renkler {
  ink: string;
  muted: string;
  line: string;
  card: string;
  bg2: string;
  blue: string;
  blueSoft: string;
  r2: string;
  r4: string;
  coral: string;
  green: string;
  yellow: string;
  font: string;
}

function renkleriOku(): Renkler {
  const s = getComputedStyle(document.documentElement);
  const v = (n: string) => s.getPropertyValue(n).trim();
  return {
    ink: v('--ink'),
    muted: v('--muted'),
    line: v('--line'),
    card: v('--card'),
    bg2: v('--bg-2'),
    blue: v('--blue'),
    blueSoft: v('--blue-soft'),
    r2: v('--m-r2'),
    r4: v('--m-r4'),
    coral: v('--coral'),
    green: v('--green'),
    yellow: v('--yellow-2'),
    font: v('--ff') || 'system-ui, sans-serif',
  };
}

/** Tema değişince yeni renkleri döndürür. */
export function useRenkler(): Renkler {
  const [r, setR] = useState(renkleriOku);
  useEffect(() => {
    const yenile = () => requestAnimationFrame(() => setR(renkleriOku()));
    addEventListener('unirota:tema', yenile);
    const mq = matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', yenile);
    return () => {
      removeEventListener('unirota:tema', yenile);
      mq.removeEventListener('change', yenile);
    };
  }, []);
  return r;
}

/** Eksen, ızgara ve ipucu için ortak ayarlar. */
/**
 * Taban sıra çubuk grafiklerinde sırası olmayan yıllar için kesik çizgili kısa bir çubuk ve üstünde "dolmadı".
 * Program o yıl açıktı ama kontenjanı dolmadığı için YÖK Atlas taban sıra vermiyor; boş yer "kapalıydı" gibi okunmasın.
 * Ana seriyle aynı yere düşsün diye ana seride de barGap: '-100%' olmalı.
 */
export function dolmadiSerisi(r: Renkler, degerler: (number | null | undefined)[], boy: number, barMaxWidth: number, yazili = true, yillar?: YilVerisi[]) {
  const metin = (i: number) => (siraYokNedeni(yillar?.[i]) === 'aciklanmadi' ? t('sıra yok') : t('dolmadı'));
  return {
    name: t('Dolmadı'),
    type: 'bar',
    barMaxWidth,
    barGap: '-100%',
    z: 1,
    data: degerler.map((v) => (v === null || v === undefined ? boy : null)),
    itemStyle: {
      color: 'transparent',
      borderColor: r.muted,
      borderType: 'dashed',
      borderWidth: 1.5,
      borderRadius: [4, 4, 0, 0],
    },
    // Dar grafiklerde yazılar üst üste biniyor; orada yalnız kutu kalır, açıklama grafiğin altında.
    label: {
      show: yazili,
      position: 'top',
      color: r.muted,
      fontSize: 11,
      fontWeight: 700,
      formatter: (o: { dataIndex: number }) => metin(o.dataIndex),
    },
    tooltip: { valueFormatter: () => t('taban sıra yok (kontenjan dolmadı ya da sıra açıklanmadı)') },
  };
}

export function temelAyarlar(r: Renkler): EChartsCoreOption {
  return {
    textStyle: { fontFamily: r.font, color: r.ink },
    animationDuration: 600,
    grid: { left: 8, right: 16, top: 36, bottom: 8, containLabel: true },
    tooltip: {
      trigger: 'axis',
      axisPointer: {
        type: 'shadow',
        shadowStyle: { color: r.bg2, opacity: 0.6 },
      },
      backgroundColor: r.card,
      borderColor: r.line,
      textStyle: { color: r.ink, fontFamily: r.font, fontSize: 14 },
      extraCssText: 'border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,.12);',
    },
  };
}

export const eksenStili = (r: Renkler) => ({
  axisLine: { lineStyle: { color: r.line } },
  axisTick: { show: false },
  axisLabel: { color: r.muted, fontSize: 13, fontFamily: r.font },
  splitLine: { lineStyle: { color: r.line, opacity: 0.6 } },
});

export function Grafik({ ayarlar, yukseklik = 260, etiket, tikla }: { ayarlar: EChartsCoreOption; yukseklik?: number; etiket: string; tikla?: (p: unknown) => void }) {
  const kutu = useRef<HTMLDivElement>(null);
  const grafik = useRef<ECharts | null>(null);
  const sonAyarlar = useRef(ayarlar);
  sonAyarlar.current = ayarlar;
  const sonTikla = useRef(tikla);
  sonTikla.current = tikla;

  useEffect(() => {
    let bitti = false;
    let temizle = () => {};
    void import('./grafikMotoru').then(({ echarts }) => {
      if (bitti || !kutu.current) return;
      const g = echarts.init(kutu.current, undefined, { renderer: 'canvas' });
      grafik.current = g;
      g.setOption(sonAyarlar.current, true);
      g.on('click', (p) => sonTikla.current?.(p));
      const ro = new ResizeObserver(() => g.resize());
      ro.observe(kutu.current);
      temizle = () => {
        ro.disconnect();
        g.dispose();
        grafik.current = null;
      };
    });
    return () => {
      bitti = true;
      temizle();
    };
  }, []);

  useEffect(() => {
    grafik.current?.setOption(ayarlar, true);
  }, [ayarlar]);

  return <div ref={kutu} className="grafik" style={{ height: yukseklik }} role="img" aria-label={etiket} />;
}
