/*
 * Kural tabanlı iç görüler. Yapay zekâ yok: yalnız bir programın yıllık taban sırası, kontenjanı ve yerleşen sayısından
 * hesaplanan sınıflar ve hazır cümleler. Cümleler "olabilir" diliyle yazılır; kesin neden söylenmez.
 * Kitaplık Türkçe şablon döndürür, bileşen t() ile çevirir.
 *
 * Yön kuralı: taban sıra sayısı BÜYÜRSE programa girmek kolaylaşmıştır, KÜÇÜLÜRSE zorlaşmıştır.
 */
import type { YilVerisi } from '../data/tipler';

export type SiraSinifi = 'sabit' | 'zorlasiyor' | 'kolaylasiyor' | 'sicrama' | 'dalgali' | 'yetersiz';

export interface Cumle {
  s: string;
  p?: Record<string, string | number>;
}

export interface Icgoru {
  anahtar: 'istikrar' | 'doluluk' | 'anlam';
  baslik: string;
  ton: 'iyi' | 'dikkat' | 'notr';
  cumleler: Cumle[];
  /** Hangi yılların hangi göstergeleri kullanıldı */
  dayanak: Cumle;
}

export interface SiraOzeti {
  sinif: SiraSinifi;
  /** (son − ilk) / ilk; eksi = girmek zorlaştı */
  oran: number;
  yillar: number[];
  ilk: number;
  son: number;
  /** Son yıldaki tek adımlık değişim (ln) */
  sonAdim: number;
}

const ESIK = 1.2; // en büyük / en küçük bu orandan azsa "sabit"
const ADIM = 0.05; // ln cinsinden, bundan küçük adımlar yön sayılmaz

export function siraOzeti(yillar: YilVerisi[]): SiraOzeti {
  const d = yillar.filter((y) => y.tabanSira !== null && y.tabanSira > 0);
  const v = d.map((y) => y.tabanSira as number);
  if (v.length < 3) return { sinif: 'yetersiz', oran: v.length > 1 ? (v[v.length - 1] - v[0]) / v[0] : 0, yillar: d.map((y) => y.yil), ilk: v[0] ?? 0, son: v[v.length - 1] ?? 0, sonAdim: 0 };
  const en = Math.min(...v);
  const eb = Math.max(...v);
  const ilk = v[0];
  const son = v[v.length - 1];
  const adimlar = v.slice(1).map((x, i) => Math.log(x / v[i]));
  const sonAdim = adimlar[adimlar.length - 1];
  const oncekiler = v.slice(0, -1);
  const oncekiOran = Math.max(...oncekiler) / Math.min(...oncekiler);
  const yon = (a: number) => (a > ADIM ? 1 : a < -ADIM ? -1 : 0);
  const yonler = adimlar.map(yon);
  const yukari = yonler.includes(1);
  const asagi = yonler.includes(-1);
  const toplam = son / ilk;
  let sinif: SiraSinifi;
  if (eb / en <= ESIK) sinif = 'sabit';
  else if (Math.abs(sonAdim) >= 0.25 && oncekiOran <= 1.25) sinif = 'sicrama';
  else if (!(yukari && asagi) && (toplam >= ESIK || toplam <= 1 / ESIK)) sinif = toplam > 1 ? 'kolaylasiyor' : 'zorlasiyor';
  else sinif = 'dalgali';
  return { sinif, oran: (son - ilk) / ilk, yillar: d.map((y) => y.yil), ilk, son, sonAdim };
}

const aralik = (l: number[]) => (l.length ? `${l[0]}–${l[l.length - 1]}` : '');
const yuzdeS = (x: number) => `${Math.round(Math.abs(x) * 100)}`;

/** Üç iç görü kartı; veri yetmeyen kart hiç üretilmez. */
export function icgoruler(yillar: YilVerisi[]): Icgoru[] {
  const sonuc: Icgoru[] = [];
  const o = siraOzeti(yillar);

  // 1) Taban sıra istikrarı
  if (o.sinif !== 'yetersiz') {
    const yl = aralik(o.yillar);
    const c: Cumle[] = [];
    let ton: Icgoru['ton'] = 'notr';
    if (o.sinif === 'sabit') {
      c.push({ s: 'Taban sırası {y} arasında hemen hiç oynamadı. Bu program yıldan yıla benzer bir sıra istiyor.', p: { y: yl } });
      ton = 'iyi';
    } else if (o.sinif === 'zorlasiyor') {
      c.push({ s: 'Taban sırası {y} arasında {a}’den {b}’e küçüldü: girmek her yıl biraz daha zorlaşıyor.', p: { y: yl, a: o.ilk, b: o.son } });
      c.push({ s: 'Bu, programa ilginin artıyor olabileceğini gösterir.' });
      ton = 'dikkat';
    } else if (o.sinif === 'kolaylasiyor') {
      c.push({ s: 'Taban sırası {y} arasında {a}’den {b}’e büyüdü: girmek her yıl biraz daha kolaylaşıyor.', p: { y: yl, a: o.ilk, b: o.son } });
      c.push({ s: 'Bu, programa ilginin azalıyor olabileceğini gösterir.' });
      ton = 'notr';
    } else if (o.sinif === 'sicrama') {
      c.push({
        s: o.sonAdim < 0 ? 'Önceki yıllar sakindi ama son yıl taban sırası bir anda küçüldü: girmek aniden zorlaştı.' : 'Önceki yıllar sakindi ama son yıl taban sırası bir anda büyüdü: girmek aniden kolaylaştı.',
      });
      c.push({ s: 'Tek yıllık sıçramalar kontenjan ya da tercih değişikliğinden de olabilir; bir sonraki yıla bakmak iyi olur.' });
      ton = 'dikkat';
    } else {
      c.push({ s: 'Taban sırası {y} arasında bir inip bir çıktı; belirli bir yön yok.', p: { y: yl } });
      c.push({ s: 'Gelecek yıl için tahmin yürütmek zor; sırana pay bırakmak iyi olur.' });
      ton = 'dikkat';
    }
    sonuc.push({
      anahtar: 'istikrar',
      baslik: 'Taban sıra ne kadar istikrarlı?',
      ton,
      cumleler: c,
      dayanak: { s: 'Dayanak: {y} yıllarının taban başarı sırası ({n} yıl).', p: { y: yl, n: o.yillar.length } },
    });
  }

  // 2) Doluluk ve talep
  const k = yillar.filter((y) => y.kontenjan !== null && y.kontenjan > 0);
  if (k.length >= 2) {
    const yl = aralik(k.map((y) => y.yil));
    const dolu = k.filter((y) => Math.min(y.yerlesen, y.kontenjan as number) / (y.kontenjan as number) >= 0.98);
    const bos = k.filter((y) => Math.min(y.yerlesen, y.kontenjan as number) / (y.kontenjan as number) < 0.95);
    const k0 = k[0].kontenjan as number;
    const k1 = k[k.length - 1].kontenjan as number;
    const kd = (k1 - k0) / k0;
    const kontYon = kd > 0.05 ? 1 : kd < -0.05 ? -1 : 0;
    const siraYon = o.sinif === 'yetersiz' ? 0 : o.oran > 0.05 ? 1 : o.oran < -0.05 ? -1 : 0; // +1: kolaylaşma
    const c: Cumle[] = [];
    let ton: Icgoru['ton'] = 'notr';
    if (dolu.length === k.length) {
      c.push({ s: '{y} arasında her yıl bütün kontenjan doldu.', p: { y: yl } });
      ton = 'iyi';
    } else if (bos.length >= 2) {
      c.push({ s: '{n} yılda kontenjanın bir kısmı boş kaldı.', p: { n: bos.length } });
      ton = 'dikkat';
    } else if (bos.length === 1) {
      c.push({ s: '{y} yılında kontenjan tam dolmadı; diğer yıllarda doldu.', p: { y: bos[0].yil } });
    }
    if (kontYon === -1 && siraYon === -1) c.push({ s: 'Kontenjan %{p} azaldı ve taban sırası da küçüldü; talep artıyor olabilir.', p: { p: yuzdeS(kd) } });
    else if (kontYon === 1 && siraYon === 1 && bos.length > 0) c.push({ s: 'Kontenjan %{p} arttı, taban sırası büyüdü ve boş yer kaldı; talep zayıflıyor olabilir.', p: { p: yuzdeS(kd) } });
    else if (kontYon === 1 && bos.length === 0) c.push({ s: 'Kontenjan %{p} arttı ama yine de doldu; talep güçlü olabilir.', p: { p: yuzdeS(kd) } });
    else if (kontYon === -1 && siraYon === 1) c.push({ s: 'Kontenjan %{p} azaldı ama taban sırası büyüdü; ilgi azalıyor olabilir.', p: { p: yuzdeS(kd) } });
    else if (kontYon === 0) c.push({ s: 'Kontenjan bu yıllarda yaklaşık aynı kaldı.' });
    if (c.length) {
      sonuc.push({
        anahtar: 'doluluk',
        baslik: 'Doluluk ve talep',
        ton,
        cumleler: c,
        dayanak: { s: 'Dayanak: {y} yıllarının kontenjan ve yerleşen sayısı ({n} yıl).', p: { y: yl, n: k.length } },
      });
    }
  }

  // 3) Bu değişim ne anlama geliyor? Önceki iki kartın sonucunu öğrenciye dönük özetler.
  if (sonuc.length) {
    const i = sonuc.find((x) => x.anahtar === 'istikrar');
    const dd = sonuc.find((x) => x.anahtar === 'doluluk');
    const c: Cumle[] = [];
    if (o.sinif === 'zorlasiyor') c.push({ s: 'Sıran bu programın geçen yılki taban sırasına yakınsa riskli olabilir; gelecek yıl sıra daha da küçük olabilir.' });
    else if (o.sinif === 'kolaylasiyor') c.push({ s: 'Sıran sınırdaysa şansın geçen yıldan iyi olabilir; yine de bu yönün sürmesi garanti değil.' });
    else if (o.sinif === 'sabit') c.push({ s: 'Geçmiş yıllara bakarak sıranın tutup tutmadığını rahat tahmin edebilirsin.' });
    else if (o.sinif === 'sicrama') c.push({ s: 'Son yılın sonucunu tek başına referans alma; önceki yıllarla birlikte düşün.' });
    else if (o.sinif === 'dalgali') c.push({ s: 'Yıllar arası fark büyük olduğundan tercih listende güvenli seçenekler de bulundur.' });
    if (dd && dd.ton === 'iyi') c.push({ s: 'Kontenjanın her yıl dolması, boş kalma ihtimalinin düşük olduğunu gösterir.' });
    if (dd && dd.ton === 'dikkat' && i) c.push({ s: 'Boş kalan yıllar olduğu için taban sıra o yıllarda yanıltıcı olabilir.' });
    if (c.length) {
      c.push({ s: 'Bu yorumlar yalnız geçmiş sayılara bakar; kesin neden söylemez ve gelecek yılı garanti etmez.' });
      sonuc.push({ anahtar: 'anlam', baslik: 'Bu değişim ne anlama geliyor?', ton: 'notr', cumleler: c, dayanak: { s: 'Dayanak: yukarıdaki iki kartın sonuçları.' } });
    }
  }
  return sonuc;
}

/** Benzer program adayı için uzaklık: taban sırasının log farkı, bölüm grubu dışındaysa ceza. */
export function benzerlikPuani(a: number, b: number, ayniGrup: boolean): number {
  return Math.abs(Math.log(a / b)) + (ayniGrup ? 0 : 0.15);
}
