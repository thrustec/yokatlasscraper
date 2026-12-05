/**
 * Üniversite tanıtım bilgileri (kuruluş, yerleşke, web sitesi, kısa yazı).
 * Şimdilik 6 üniversite için ÖRNEK olarak elle yazıldı; ileride ETL'den `universite_tanitim` tablosuyla gelecek
 * (bkz. Emre için yazılan backend notu). Anahtar YÖK'teki üniversite adı. Metinler t() ile İngilizceye çevrilir.
 */
export interface Tanitim {
  kurulus: number;
  yerleske: string;
  dil: string;
  web: string;
  ozet: string;
}

export const TANITIM: Record<string, Tanitim> = {
  'Boğaziçi Üniversitesi': {
    kurulus: 1863,
    yerleske: 'Güney Kampüs, Bebek (İstanbul)',
    dil: 'İngilizce',
    web: 'https://bogazici.edu.tr',
    ozet: '1863’te Robert College olarak kuruldu, 1971’de Boğaziçi Üniversitesi adını aldı. Derslerin dili İngilizce.',
  },
  'Orta Doğu Teknik Üniversitesi': {
    kurulus: 1956,
    yerleske: 'Çankaya (Ankara)',
    dil: 'İngilizce',
    web: 'https://www.metu.edu.tr',
    ozet: '1956’da kuruldu. Derslerin dili İngilizce; yerleşkenin içinde büyük bir orman var.',
  },
  'İstanbul Teknik Üniversitesi': {
    kurulus: 1773,
    yerleske: 'Ayazağa, Maslak (İstanbul)',
    dil: 'Türkçe ve İngilizce',
    web: 'https://www.itu.edu.tr',
    ozet: 'Kökleri 1773’te kurulan Mühendishane-i Bahr-i Hümayun’a dayanır; Türkiye’nin en eski teknik üniversitesidir.',
  },
  'Hacettepe Üniversitesi': {
    kurulus: 1967,
    yerleske: 'Sıhhiye ve Beytepe (Ankara)',
    dil: 'Türkçe ve İngilizce',
    web: 'https://www.hacettepe.edu.tr',
    ozet: '1967’de üniversite oldu. Sağlık bölümleri çoğunlukla Sıhhiye’de, diğer bölümler Beytepe’de.',
  },
  'Ege Üniversitesi': {
    kurulus: 1955,
    yerleske: 'Bornova (İzmir)',
    dil: 'Türkçe ve İngilizce',
    web: 'https://ege.edu.tr',
    ozet: '1955’te kuruldu; İzmir’in ilk üniversitesidir. Ana yerleşkesi Bornova’da.',
  },
  'Koç Üniversitesi': {
    kurulus: 1993,
    yerleske: 'Rumelifeneri, Sarıyer (İstanbul)',
    dil: 'İngilizce',
    web: 'https://www.ku.edu.tr',
    ozet: '1993’te kurulan bir vakıf üniversitesi. Derslerin dili İngilizce.',
  },
};
