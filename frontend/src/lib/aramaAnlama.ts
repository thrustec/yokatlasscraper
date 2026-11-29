/*
 * Arama kutusuna yazılan bazı kelimeleri filtreye çevirir: "vakıf", "devlet", "İngilizce", "tam burslu",
 * "%50 indirimli", "ücretli" gibi. Kalan kelimeler bölüm, üniversite ve şehir adında aranır.
 * Örnek: "ingilizce tam burslu bilgisayar" -> dil İngilizce, burs Tam burslu, metin "bilgisayar".
 */
import type { Burs, UniTuru } from '../data/tipler';
import { sade } from './metin';

export interface AramaAnlami {
  /** filtre olarak anlaşılan kelimeler çıkarıldıktan sonra kalan metin (sadeleştirilmiş) */
  kalan: string;
  tur?: UniTuru;
  burs?: Burs;
  dil?: string;
}

/** İngilizce yazılan dil adları da tanınsın. */
const DIL_EN: Record<string, string> = { english: 'İngilizce', german: 'Almanca', french: 'Fransızca', arabic: 'Arapça', russian: 'Rusça' };

export function aramayiAnla(q: string, diller: string[]): AramaAnlami {
  let s = ` ${sade(q).replace(/\s+/g, ' ')} `;
  const sonuc: AramaAnlami = { kalan: '' };
  const al = (re: RegExp) => {
    if (!re.test(s)) return false;
    s = s.replace(re, ' ');
    return true;
  };

  if (al(/ (?:%\s?50|50\s?%|yuzde\s?50)(?: indirimli| burslu| scholarship)? /)) sonuc.burs = '%50 indirimli';
  else if (al(/ (?:%\s?25|25\s?%|yuzde\s?25)(?: indirimli| burslu| scholarship)? /)) sonuc.burs = '%25 indirimli';
  else if (al(/ (?:tam burslu|burslu|tam burs|full scholarship|scholarship)(?: programlar| programs)? /)) sonuc.burs = 'Tam burslu';
  else if (al(/ (?:ucretli|paid)(?: programlar| programs)? /)) sonuc.burs = 'Ücretli';

  // "Özel Eğitim", "Public Administration" gibi bölüm adları bozulmasın: "özel" ve "state/public" yalnız "üniversite" ile.
  if (al(/ (?:vakif(?: universiteleri| universitesi| universite)?|ozel universite(?:leri|si)?|foundation(?: universities| university)?|private(?: universities| university)?) /))
    sonuc.tur = 'Vakıf';
  else if (al(/ (?:devlet(?: universiteleri| universitesi| universite)?|(?:state|public) universit(?:y|ies)) /)) sonuc.tur = 'Devlet';

  for (const d of diller) {
    if (d === 'Türkçe') continue;
    // "İngilizce Öğretmenliği" bir bölüm adı: o zaman dil filtresine çevrilmez.
    if (al(new RegExp(` ${sade(d)}(?: ogretim| egitim)?(?! ogretmenligi) `))) {
      sonuc.dil = d;
      break;
    }
  }
  if (!sonuc.dil) {
    for (const [en, d] of Object.entries(DIL_EN)) {
      if (diller.includes(d) && al(new RegExp(` ${en}(?:-medium| medium| taught)?(?! language| teaching| literature) `))) {
        sonuc.dil = d;
        break;
      }
    }
  }
  sonuc.kalan = s.trim().replace(/\s+/g, ' ');
  return sonuc;
}
