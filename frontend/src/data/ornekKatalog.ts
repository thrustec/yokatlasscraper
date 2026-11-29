/*
 * Örnek veriden (uret.js) sayfaların istediği biçimi üretir.
 * Ana sayfadaki sayılarla aynı olsun diye ana sayfanın formülleri (uniInfo, hist) aynen kullanıldı.
 * Burs, öğretim dili, ücret, yerleşen gibi alanlar örnek veride yoktu; burada sabit tohumla üretiliyor.
 */
import type { BolumIstihdam, Burs, IlOzet, IlProfili, OgretimDili, ProgramDetay, ProgramOzet, UniversiteDetay, UniversiteOzet, YilVerisi } from './tipler';
import { ALL, hist, ILM, km, NAME, POP, PROGS, rng, UNIS, type Program, type Universite } from './ornek/uret.js';

const BURSLAR: Burs[] = ['Tam burslu', '%50 indirimli', '%25 indirimli', 'Ücretli'];

function ekAlanlar(x: Program): { ogretimDili: OgretimDili; burs: Burs | null; ucret: number | null } {
  const r = rng(x.id * 97 + 5);
  const ingilizce = r() < (x.v ? 0.45 : 0.18) && x.t !== 'DİL';
  // Gerçekte bazı okullarda başka diller de var (Türk-Alman: Almanca, Galatasaray: Fransızca); örnek veride de olsun.
  const uniAd = UNIS[x.u].name;
  const ozelDil = x.t === 'SAY' || x.t === 'EA' ? (uniAd.includes('Türk-Alman') ? 'Almanca' : uniAd.includes('Galatasaray') ? 'Fransızca' : null) : null;
  const dil: OgretimDili = ozelDil && r() < 0.75 ? ozelDil : ingilizce ? 'İngilizce' : 'Türkçe';
  if (!x.v) return { ogretimDili: dil, burs: null, ucret: null };
  const burs = BURSLAR[Math.min(3, Math.floor(r() * 4.2))];
  const tam = Math.round((380000 + r() * 900000) / 5000) * 5000;
  const ucret = burs === 'Tam burslu' ? null : burs === '%50 indirimli' ? tam / 2 : burs === '%25 indirimli' ? tam * 0.75 : tam;
  return { ogretimDili: dil, burs, ucret };
}

/** Örnek taban puan: sıradan yaklaşık bir eğriyle (sıra küçüldükçe puan büyür). Gerçek modda veritabanından gelir. */
export function ornekPuan(sira: number, puanTuru: string): number {
  const L = Math.log10(Math.max(100, sira));
  const ust = puanTuru === 'DİL' ? 540 : puanTuru === 'SÖZ' ? 530 : 555;
  return Math.round((ust - 25 * Math.pow(L - 2, 1.6)) * 100) / 100;
}

const OZET_ONBELLEK = new Map<number, ProgramOzet>();
export function programOzeti(x: Program): ProgramOzet {
  let o = OZET_ONBELLEK.get(x.id);
  if (!o) {
    const u = UNIS[x.u];
    o = {
      id: x.id,
      ad: x.n,
      bolum: x.n,
      universiteId: u.id,
      universiteAd: u.name,
      universiteKisa: u.short,
      il: x.p,
      ilAd: NAME[x.p],
      tur: u.tur,
      puanTuru: x.t,
      tabanSira: x.tb,
      tabanPuan: ornekPuan(x.tb, x.t),
      kontenjan: x.k,
      yerlesen: yillar(x)[3].yerlesen,
      ...ekAlanlar(x),
    };
    OZET_ONBELLEK.set(x.id, o);
  }
  return o;
}

export const tumProgramlar = (): ProgramOzet[] => PROGS.map(programOzeti);

export function universiteOzeti(u: Universite): UniversiteOzet {
  return { id: u.id, ad: u.name, kisa: u.short, il: u.p, ilAd: NAME[u.p], tur: u.tur, lat: u.lat, lon: u.lon };
}
export const tumUniversiteler = (): UniversiteOzet[] => UNIS.map(universiteOzeti);

export function tumIller(): IlOzet[] {
  return ALL.map((p) => ({ plaka: p.p, ad: p.n, universiteSayisi: p.uni, programSayisi: p.nProg }));
}

/** Ana sayfadaki uniInfo ile aynı formül. */
function uniBilgisi(u: Universite) {
  const r = rng(u.id * 53 + 11);
  const ps = PROGS.filter((x) => x.u === u.id).sort((a, b) => a.tb - b.tb);
  const kont = ps.reduce((a, x) => a + x.k, 0);
  return {
    ps,
    kont,
    stu: Math.round((kont * 4.4 + 400 + r() * 2600) / 100) * 100,
    pub: Math.round(((u.pre < -0.1 ? 1400 : 150) + r() * 900) * (u.v ? 0.6 : 1)),
    d: km(ILM[u.p], [u.lat, u.lon]),
  };
}

export function universiteDetayi(id: number): UniversiteDetay | null {
  const u = UNIS[id];
  if (!u) return null;
  const I = uniBilgisi(u);
  return {
    ...universiteOzeti(u),
    programSayisi: I.ps.length,
    kontenjan: I.kont,
    ogrenci: I.stu,
    yayin: I.pub,
    merkezeKm: I.d,
    programlar: I.ps.map(programOzeti),
  };
}

function yillar(x: Program): YilVerisi[] {
  // Örnek modda hist() hep dört sayı verir (null yalnız gerçek modda olur).
  const h = hist(x).map((v) => v ?? x.tb);
  const r = rng(x.id * 13 + 3);
  const ucretli = x.v && ekAlanlar(x).burs !== 'Tam burslu';
  // Kontenjan yıllar içinde biraz değişir. Programların çoğu tam dolar; boş yer, taban sırası çok büyük
  // (talebi az) programlarda ve ücretli vakıf programlarında görülür.
  return h.map((tb, i) => {
    const k = i === 3 ? x.k : Math.max(5, Math.round((x.k * (0.88 + r() * 0.24)) / 5) * 5);
    const risk = Math.max(0, (Math.log10(Math.max(300, tb)) - 5.25) / 0.85) + (ucretli ? 0.25 : 0);
    const dolu = r() < 0.92 - risk * 0.7;
    const doluluk = dolu ? 1 : Math.max(0.3, 1 - Math.min(1, risk) * (0.15 + r() * 0.5) - r() * 0.04);
    return { yil: 2023 + i, tabanSira: tb, tabanPuan: ornekPuan(tb, x.t), kontenjan: k, yerlesen: Math.round(k * doluluk) };
  });
}

export function programDetayi(id: number): ProgramDetay | null {
  const x = PROGS[id];
  if (!x) return null;
  const digerleri = PROGS.filter((y) => y.n === x.n && y.id !== x.id)
    .sort((a, b) => Math.abs(a.tb - x.tb) - Math.abs(b.tb - x.tb))
    .slice(0, 6)
    .sort((a, b) => a.tb - b.tb)
    .map(programOzeti);
  return { ...programOzeti(x), yillar: yillar(x), digerleri };
}

/** Tüm programların dört yıllık verisi (panolar için), bir kez hesaplanır. */
let YILLAR_ONBELLEK: Map<number, YilVerisi[]> | null = null;
export function tumYillar(): Map<number, YilVerisi[]> {
  if (!YILLAR_ONBELLEK) YILLAR_ONBELLEK = new Map(PROGS.map((x) => [x.id, yillar(x)]));
  return YILLAR_ONBELLEK;
}

/**
 * İl profilleri. Dış veri alanları ÖRNEKTİR: gerçek değerler TÜİK, SEGE-2022, TCMB EVDS ve OpenAlex'ten
 * ETL ile gelecek. Burada büyük illere biraz daha yüksek gelir verilerek tutarlı görünen sayılar üretiliyor.
 */
let IL_ONBELLEK: IlProfili[] | null = null;
export function ilProfilleri(): IlProfili[] {
  if (IL_ONBELLEK) return IL_ONBELLEK;
  const ham = ALL.map((il) => {
    const r = rng(il.p * 4111 + 17);
    const nufus = Math.round(((POP[il.p] ?? 18 + r() * 70) * 10000 + r() * 9000) / 100) * 100;
    const unis = UNIS.filter((u) => u.p === il.p);
    const ps = PROGS.filter((x) => x.p === il.p);
    const buyukluk = Math.log10(nufus);
    const gelir = 0.55 + (buyukluk - 5) * 0.32 + (r() - 0.5) * 0.35 + (il.p === 34 || il.p === 41 || il.p === 6 ? 0.45 : 0);
    return {
      plaka: il.p,
      ad: il.n,
      nufus,
      genc: Math.round((nufus * (0.095 + r() * 0.045)) / 100) * 100,
      gsyhKisi: Math.round((260000 * Math.max(0.45, gelir)) / 1000) * 1000,
      segeSira: 0,
      kiraArtis: Math.round(28 + r() * 40),
      universiteSayisi: unis.length,
      programSayisi: ps.length,
      kontenjan: ps.reduce((a, x) => a + x.k, 0),
      yayin: unis.reduce((a, u) => a + uniBilgisi(u).pub, 0),
      _sege: gelir + (r() - 0.5) * 0.25,
    };
  });
  [...ham].sort((a, b) => b._sege - a._sege).forEach((x, i) => (x.segeSira = i + 1));
  IL_ONBELLEK = ham.map(({ _sege, ...x }) => (void _sege, x));
  return IL_ONBELLEK;
}

/**
 * Bölüm mezunlarının istihdamı, ÖRNEK. Gerçeği TÜİK'in "Yükseköğretim Mezunları İşgücü İstatistikleri"
 * tablosundan (2022–2025, bölüm bazında) ETL ile gelecek. Gruba göre makul bir düzey + bölüme özgü sapma.
 */
const ISTIHDAM_DUZEYI: Record<string, number> = {
  tip: 93, dis: 88, bil: 84, muh: 78, huk: 74, psi: 63, ogr: 60, isl: 69, sag: 82, ilt: 58, mim: 70, dil: 61, fen: 57, sos: 54, dig: 64,
};
export function bolumIstihdami(ad: string, grup: string): BolumIstihdam {
  let h = 7;
  for (const c of ad) h = (h * 31 + c.charCodeAt(0)) % 1_000_003;
  const r = rng(h);
  const temel = (ISTIHDAM_DUZEYI[grup] ?? 64) + (r() - 0.5) * 10;
  const egim = (r() - 0.4) * 2.2;
  const yillar = [2022, 2023, 2024, 2025].map((yil, i) => ({
    yil,
    oran: Math.round(Math.max(35, Math.min(97, temel + egim * (i - 3) + (r() - 0.5) * 2.4))),
  }));
  const son = yillar[yillar.length - 1].oran;
  return { yillar, ilkIsAy: Math.round(Math.max(2, (100 - son) / 5 + 1.5 + r() * 3)) };
}
