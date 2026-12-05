# ÜniRota dönem sonu teslimi

İstanbul Kültür Üniversitesi, Software Development with Standards

Emre Cantürk ve Merve Gündoğdu

Proje ilk iki ders raporunda *YÖK Atlas: University and Program Search and Comparison Web Application* adıyla kayıtlıdır. ÜniRota arayüzünde adaylar programları arar, şehir, üniversite türü ve puan türüyle daraltır ve kontenjan, taban puan ile başarı sırasını karşılaştırır.

Bu ders sürümü Case Studies ortak kod tabanının 5 Aralık 2026 tarihli kesitinden (6c70c5a) hazırlanmıştır. Aktarım mevcut ders deposuna bir kod kesiti olarak eklenmiştir.

## Hızlı demo

Node.js 22.12 veya üzeri ile depo kökünden çalıştırın.

```sh
cd frontend
npm ci
npm run build
npm run preview -- --host 127.0.0.1
```

http://127.0.0.1:4173/ adresini açın. Varsayılan mod örnek veriyle çalışır. Analiz panelini örnek modda açmak için `demo` ve `unirota` bilgilerini kullanın.

1. Arama sayfasında Bilgisayar Mühendisliği yazın. SAY ve İstanbul filtrelerini seçin.
2. Üniversite karşılaştırmasında bir bölüm ve iki okul seçin. Kontenjan, taban sıra ve taban puan satırlarını inceleyin.
3. Analiz panelini açın. Girişten sonra panel genel bakışına dönüldüğünü kontrol edin.

## Teknik belgeler ve kalite kontrolü

- [Web uygulaması](../../frontend/README.md), [veri modeli](../YOKATLAS_DATABASE_REFERENCE.md) ve [FastAPI modülü](../../backend/main.py). Çalışan API, OpenAPI şemasını `/openapi.json` adresinde sunar.
- [CI/CD iş akışı](../../.github/workflows/ders-ci-cd.yml) Python, ayrı PostgreSQL 17 veritabanları, yönetim paneli ve derlenmiş örnek web üzerinde tarayıcı testleri çalıştırır.
- Ana dalda kontroller başarılı olduğunda kaynak kod ZIP’i, örnek web derlemesi ve JUnit raporları aynı commit bilgisiyle Actions artefaktı olarak yayımlanır.
- Resmî üç PDF ile ayrıştırma kontrolü, arşiv dosyaları sağlandığında yerelde çalıştırılabilir. CI üretim veritabanı veya erişim bilgisi gerektirmez.
- Teknik rapor, şema eki, demo rehberi, test raporu ve sunum teslim belgelerine eklenmiştir.
