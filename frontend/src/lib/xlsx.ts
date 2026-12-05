/*
 * Bağımlılıksız küçük XLSX yazıcı: tek sayfa, başlık satırı kalın ve sabit, sayılar sayı olarak, metinler metin olarak.
 * XLSX bir ZIP dosyasıdır; burada sıkıştırmasız ("store") ZIP yazılır, Excel ve LibreOffice sorunsuz açar.
 * Yalnız indirme düğmesine basılınca yüklenir (dinamik import), sayfa açılışını yavaşlatmaz.
 */
type Hucre = string | number | null;

const kodla = (s: string) => new TextEncoder().encode(s);

let crcTablosu: Uint32Array | null = null;
function crc32(b: Uint8Array): number {
  if (!crcTablosu) {
    crcTablosu = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      crcTablosu[n] = c >>> 0;
    }
  }
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = crcTablosu[(c ^ b[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function zipYap(dosyalar: { ad: string; veri: Uint8Array }[]): Uint8Array {
  const parcalar: Uint8Array[] = [];
  const merkez: Uint8Array[] = [];
  let konum = 0;
  for (const d of dosyalar) {
    const ad = kodla(d.ad);
    const crc = crc32(d.veri);
    const yerel = new DataView(new ArrayBuffer(30));
    yerel.setUint32(0, 0x04034b50, true);
    yerel.setUint16(4, 20, true);
    yerel.setUint16(6, 0x0800, true); // dosya adları UTF-8
    yerel.setUint32(14, crc, true);
    yerel.setUint32(18, d.veri.length, true);
    yerel.setUint32(22, d.veri.length, true);
    yerel.setUint16(26, ad.length, true);
    parcalar.push(new Uint8Array(yerel.buffer), ad, d.veri);
    const mer = new DataView(new ArrayBuffer(46));
    mer.setUint32(0, 0x02014b50, true);
    mer.setUint16(4, 20, true);
    mer.setUint16(6, 20, true);
    mer.setUint16(8, 0x0800, true);
    mer.setUint32(16, crc, true);
    mer.setUint32(20, d.veri.length, true);
    mer.setUint32(24, d.veri.length, true);
    mer.setUint16(28, ad.length, true);
    mer.setUint32(42, konum, true);
    merkez.push(new Uint8Array(mer.buffer), ad);
    konum += 30 + ad.length + d.veri.length;
  }
  const merkezBoyu = merkez.reduce((a, x) => a + x.length, 0);
  const son = new DataView(new ArrayBuffer(22));
  son.setUint32(0, 0x06054b50, true);
  son.setUint16(8, dosyalar.length, true);
  son.setUint16(10, dosyalar.length, true);
  son.setUint32(12, merkezBoyu, true);
  son.setUint32(16, konum, true);
  const hepsi = [...parcalar, ...merkez, new Uint8Array(son.buffer)];
  const cikti = new Uint8Array(hepsi.reduce((a, x) => a + x.length, 0));
  let o = 0;
  for (const x of hepsi) {
    cikti.set(x, o);
    o += x.length;
  }
  return cikti;
}

const xmlKacis = (s: string) =>
  // eslint-disable-next-line no-control-regex
  s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function sutunAdi(i: number): string {
  let s = '';
  for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}

export function xlsxYap(basliklar: string[], satirlar: Hucre[][], sayfaAdi = 'Veri'): Uint8Array {
  const hucre = (v: Hucre, r: number, c: number, baslik = false) => {
    const ad = `${sutunAdi(c)}${r}`;
    const stil = baslik ? ' s="1"' : '';
    if (v === null || v === '') return '';
    if (typeof v === 'number' && Number.isFinite(v)) return `<c r="${ad}"${stil}><v>${v}</v></c>`;
    return `<c r="${ad}"${stil} t="inlineStr"><is><t xml:space="preserve">${xmlKacis(String(v))}</t></is></c>`;
  };
  const satir = (l: Hucre[], r: number, baslik = false) => `<row r="${r}">${l.map((v, c) => hucre(v, r, c, baslik)).join('')}</row>`;
  const genislik = basliklar.map((b, c) => {
    const uz = Math.max(b.length, ...satirlar.slice(0, 200).map((l) => String(l[c] ?? '').length));
    return `<col min="${c + 1}" max="${c + 1}" width="${Math.min(60, Math.max(8, uz + 2))}" customWidth="1"/>`;
  });
  const sayfa =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' +
    `<cols>${genislik.join('')}</cols><sheetData>${satir(basliklar, 1, true)}${satirlar.map((l, i) => satir(l, i + 2)).join('')}</sheetData></worksheet>`;
  const ad = xmlKacis(sayfaAdi.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31) || 'Veri');
  const baslik = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  return zipYap([
    {
      ad: '[Content_Types].xml',
      veri: kodla(
        `${baslik}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
      ),
    },
    {
      ad: '_rels/.rels',
      veri: kodla(`${baslik}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`),
    },
    {
      ad: 'xl/workbook.xml',
      veri: kodla(`${baslik}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${ad}" sheetId="1" r:id="rId1"/></sheets></workbook>`),
    },
    {
      ad: 'xl/_rels/workbook.xml.rels',
      veri: kodla(
        `${baslik}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
      ),
    },
    {
      ad: 'xl/styles.xml',
      veri: kodla(
        `${baslik}<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
      ),
    },
    { ad: 'xl/worksheets/sheet1.xml', veri: kodla(sayfa) },
  ]);
}
