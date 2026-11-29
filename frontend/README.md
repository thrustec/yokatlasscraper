# ÜniRota sitesi (frontend)

YÖKAtlas Intelligence projesinin herkese açık sitesi. Tasarım: Tasarım 4 v4 ("Hayalindeki kampüs nerede?").
React 19 + TypeScript + Vite. Ana sayfadaki 3B harita three.js 0.149 ile çiziliyor.

## Çalıştırma

```bash
cd frontend
npm install
npm run dev          # http://localhost:5173
```

Varsayılan olarak **örnek modda** çalışır: backend gerekmez, sayılar örnektir.
Giriş için örnek hesap: `demo` / `unirota`.

Backend'e bağlamak için `.env.example` dosyasını `.env.local` adıyla kopyalayın ve
`VITE_API_MODE=gercek` yapın (ayrıntılar dosyanın içinde).

| Komut | Ne yapar |
| --- | --- |
| `npm run dev` | Geliştirme sunucusu |
| `npm run build` | Sunucu için `dist/` klasörü üretir |
| `npm run build:onizleme` | Her şeyi tek `dist/index.html` dosyasına gömer (paylaşılabilir önizleme) |
| `npm run typecheck` | TypeScript kontrolü |

## Sayfalar

| Adres | Sayfa | Giriş gerekir mi |
| --- | --- | --- |
| `/` | Ana sayfa (sahne, harita, bölümler, karşılaştırma, panolar). İçinde `#pano-...` bölümleri | Hayır |
| `/ara` | Arama: program, üniversite, şehir. Süzgeçler adres çubuğunda (`?q=&pt=&tur=&il=&min=&max=&burs=&dil=&kmin=`) | Hayır; CSV / JSON indirme girişli |
| `/universiteler` | Bütün üniversiteler (ara, tür, şehir, sırala) | Hayır |
| `/universite/:id` | Üniversite sayfası (6 örnek üniversitede "Hakkında" kutusu) | Hayır; "Talep analizi" girişli |
| `/program/:id` | Program sayfası: dört yılın taban sırası, kontenjanı, doluluğu | Hayır; "Bu programı nasıl okumalı?" yorumu girişli |
| `/bolumler` | Bütün bölümler: ara, resimli gruplar (ana sayfadakiyle aynı), puan türü, A–Z. Seçimler adreste (`?q=&g=muh&pt=SAY&s=okul`) | Hayır |
| `/bolum/:slug` | Bölüm sayfası, tamamı veriden: tek cümle + YÖK Atlas bağlantısı, okul / şehir / kontenjan sayıları, en zor ve en kolay okul, sıra aralıklarına göre program sayısı (çubuklar), TÜİK mezun istihdamı, 3B harita ve okul listesi (`?il=34&tur=&dil=&s=kolay`), benzer bölümler | Hayır; dört yıllık eğilim girişli |
| `/sira` | "Sıram var": başarı sırasına göre kesin sayı (veri) ve Rahat / Sınırda / Zor (tahmin), harita, liste. Ana sayfadaki 3B harita (`src/lib/harita3b.js`) burada da kullanılıyor. Seçimler adreste (`?s=85000&pt=EA&b=Psikoloji&b=İşletme&tur=&il=34,6&ev=55&burs=tam,y50&dil=İngilizce&g=0`; birden çok bölüm, şehir ve burs türü seçilebilir) | Hayır |
| `/karsilastir` | Beş üniversiteye kadar, bir bölümde karşılaştırma. Boş açılır: 1) bölüm, 2) süzgeçler (şehir, tür, dil, sıra aralığı; hepsinde "Hepsi"), 3) uygun okullar listesinden "Ekle". Adres: `?b=Bilgisayar Mühendisliği&u=12,34&il=34,6&tur=Devlet&dil=İngilizce&sira=10|50|100|100+&burs=tam|50|25|ucretli` (`burs` yalnız vakıf okullarına uygulanır). Ana sayfadaki iki okullu kart ve üniversite sayfası `?u=` ile buraya bağlanır | Hayır |
| `/karsilastir/programlar` | Program karşılaştır: beş programa kadar (`?p=12,34`), aynı okulun burslu ve %50 programı da | Hayır |
| `/karsilastir/burs` | Burslu ve ücretli: tam burslu, %50, %25, ücretli; aynı okulda tam burslu ile ücretli sıra farkı | Hayır |
| `/giris` | Giriş | Hayır |
| `/panel` | Analiz paneli: genel bakış | Evet |
| `/panel/trend` | Dört yılın trendi (bölüm, tür, şehir seçilir) | Evet |
| `/panel/talep` | Talep değişimi ve boş kalan kontenjan | Evet |
| `/panel/il` | İl profili: TÜİK, SEGE, EVDS, OpenAlex (`?il=6`) | Evet |

Eski panel adresleri (`/panel/karsilastir`, `/panel/burs`, `/panel/universite-karsilastir`) herkese açık `/karsilastir` sayfalarına yönlenir.

Ana sayfanın eski bağlantıları da çalışır: `/#sira` → `/sira`, `/#uni-3` → `/universite/3`, `/#prog-12` → `/program/12`,
`/#il-35` haritada İzmir'i açar.

Sunucuda tüm adresler `index.html`'e yönlendirilmeli (nginx: `try_files $uri /index.html;`).

## Sunucuyu güncelleme

Sunucuda site Caddy ile `/srv/unirota/dist` klasöründen sunulur (`127.0.0.1:8010`, tünelle açılır).
Sunucuda Node yoktur; `guncelle-site.sh` GitHub'daki son kodu çeker, siteyi geçici bir Node kutusunda
(Docker, `node:22-slim`) canlı veri ayarlarıyla derler ve klasöre koyar. Önceki sürüm `dist.onceki`'de kalır.

```bash
sudo bash /opt/yokatlas-admin/repo/frontend/guncelle-site.sh            # elle güncelle
sudo bash /opt/yokatlas-admin/repo/frontend/guncelle-site.sh --geri-al  # önceki sürüme dön
sudo bash /opt/yokatlas-admin/repo/frontend/otomatik-guncelleme-kur.sh  # 5 dakikada bir kendiliğinden
```

Otomatik güncelleme yalnız `main`'de `frontend/` değişince derler. Kayıtlar: `journalctl -u unirota-site-guncelle`.

## Hız

- Her sayfanın kodu ayrı parça (`App.tsx` içinde `lazy`); 3B harita (three.js) ve grafikler (ECharts,
  `components/grafikMotoru.ts`) yalnız gereken sayfada iner.
- Büyük tablolar (programlar, yıllar) sayfa kodu inerken istenmeye başlar (`onYukle`, `api/katalog.ts`) ve
  tarayıcıda 5 dakika saklanır (IndexedDB, `SAKLAMA_MS`). Veritabanındaki bir değişiklik en geç 5 dakikada görünür.

Kural: ham veri herkese açık, bizim yorumladığımız analizler girişli. Giriş isteyen bölümler frontend'de
yalnızca gizlenir; asıl koruma backend'de olmalı (401).
Backend'in neleri sağlaması gerektiği Emre'ye ayrı bir notla iletildi.

## Dil (Türkçe / İngilizce)

Üst menüdeki **EN / TR** düğmesi dili değiştirir (eski "A+" düğmesinin yerinde). Seçim tarayıcıda saklanır.

- Metinler kodda Türkçe yazılır ve `t('Türkçe metin')` ile sarılır. İngilizcesi `src/i18n/en.ts` içinde,
  anahtar Türkçe metnin kendisi. Değişken için: `t('{il} haritası', { il: 'İzmir' })`.
- Sayılar `sayi(12345)` ile yazılır (TR `12.345`, EN `12,345`).
- Ana sayfanın işaretlemesinde (`homeMarkup.html`) metinler `{{Türkçe metin}}` biçiminde.
- Eksik çeviri var mı: `python3 scripts/ceviri-kontrol.py`

## Klasörler

```
src/
  api/            backend istekleri (istemci, oturum, veri, katalog) ve örnek mod
  auth/           oturum bağlamı, giriş gerektiren sayfa koruması
  components/     ortak parçalar (üst menü, simgeler, grafik, kilitli kutu, sayı kutucuğu)
  data/           veri tipleri, örnek katalog, sabitler
  data/geo/       il ve ilçe sınırları (OpenStreetMap, ODbL)
  data/ornek/     örnek veri üreticisi (gerçek veri gelene kadar)
  i18n/           dil seçimi, t() ve İngilizce sözlük
  lib/            küçük yardımcılar (metin sadeleştirme, CSV, kampüs çizimi) ve harita3b.js:
                  ana sayfanın 3B / düz Türkiye haritası (components/Harita3B.tsx ile React'te de kullanılır)
  pages/home/     ana sayfa: onaylanan tasarımın işaretlemesi ve kodu
  pages/ara/      arama sayfası
  pages/universite/, pages/program/
  pages/sira/     "Sıram var" sayfası (tahmin kuralı: lib/sansTahmini.ts)
  pages/bolumler/, pages/bolum/
                  bölüm listesi ve bölüm sayfası (gruplar, bölüm adı ve adres kuralı: lib/bolumler.ts)
  pages/giris/    giriş sayfası
  pages/panel/    analiz paneli ve panoları
  styles/         renk jetonları (açık/koyu tema) ve sayfa stilleri
```

Ana sayfa onaylanan tasarım dosyasından olduğu gibi taşındı (`homeMarkup.html` + `homeLegacy.js`).
Yeni sayfalar React bileşeni olarak yazılıyor; ana sayfanın parçaları zamanla bileşenlere bölünecek.

## Lisanslar

İl ve ilçe sınırları © OpenStreetMap katkıda bulunanlar (ODbL 1.0), geoBoundaries üzerinden.
İl ve ilçe adları: turkiye-api, Ubeyde Emir Özdemir (MIT). Sayfa sonundaki kaynak satırı kalmalı.
