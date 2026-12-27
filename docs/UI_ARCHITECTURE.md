# Denge arayüz mimarisi

## Tutar girişi ve okunabilirlik

Maaşta metin alanı ve ondalık klavye kullanılır. Kaydetmeden önce yerel binlik grupları, kuruş hassasiyeti ve güvenli aralık doğrulanır. Örneğin `50.000,00` tam elli bin TL'dir. Kasa payı oluştururken boş tutar sıfırdır. Düzenleme sırasında silinen veya bozuk tutar reddedilir. Geçerli çoklu gruplar korunur.

Alınanlar satırında fiyat, tarih ve karar süresi bağımsız sarılır. V2 metin ve rozet kontrastı ile Bildirimler bölgesi [Playwright testinde](../tests/e2e/v2-quality-ux.spec.ts) denetlenir. Canlı duyuru tekil mesajın durum veya uyarı rolündedir.

Sayfa ve arama listeleri kaydırma çubuğu için sabit yer ayırır. Fareyle kullanılan ekranlarda çubuk tema renklerini kullanır. Dokunmatik ekranlarda ve zorunlu sistem renklerinde tarayıcının çizimi korunur. Menü ve formlar `useBodyScrollLock` ile açılır. Kilit, oluğun genişliğini arka plana aktarır. Böylece karartma bütün pencereyi kaplar, içerik aynı yerde kalır ve son pencere kapandığında kaydırma konumu geri gelir. [V2 kabul testleri](DENGE_V2.md#gezinti-ve-kaydırma-denetimi).

Bildirim merkezi `/?bolum=bildirim` yolundadır. Finansal kontrol ve Geliştirme aynı sayfada yerel sekmelerdir. Sekme değiştirmek düzenlemeyi korur. Kalıcı yerel kopya için Taslağı kaydet gerekir.


Üretim varsayılanı [Denge V2](DENGE_V2.md). Aşağıdaki klasik ekran eşlemeleri yerel uyumluluk testleri için korunur.

[Denge V2](DENGE_V2.md) aynı hesapları ayrı bir gezinme yapısı ve beş ana bölümde sunar.
V2 içinde bölüm dizini, arama grupları ve üst bölüm oku `src/v2/navigation.ts` içindeki eşlemeyi izler. Klasik sürümde `HubNav` korunur.

Aralık 2026. Bu belge ortak arayüz kurallarını ve ekranların görevini
tanımlar. Uygulama kaynakları `src/index.css`, `src/components/Layout.tsx`,
`src/components/navigation.ts`, `src/components/BottomNav.tsx` ve
`src/components/HubNav.tsx` dosyalarıdır.
[Rota haritası](PROJECT_CONTEXT.md#route-model) ·
[Türkçe arayüz sözlüğü](UI_GLOSSARY.md) ·
[Güncel görseller](screenshots/README.md)

## Konum ve gezinme

- Masaüstü sol menüsünde **Günlük işler** grubu Özet, Hesaplar, Ödemeler ve
  Varlıklar'ı, **Borç ve alacak** Kişiler ve Krediler’i, **İnceleme** Analiz ve Kontrol’ü
  gösterir. Dar masaüstünde etiketli kompakt menü, 768 px altında mobil alt
  menü kullanılır. Sol menü kısa pencerelerde kayabilir.
- Mobil alt menü dört günlük hedef ve **Diğer** düğmesinden oluşur. Diğer,
  yönetim hedeflerini, tema seçimini ve çıkışı açar. Panel Escape ile kapanır
  ve odağı tetikleyiciye döndürür. Yeni rota baştan açılır. Bölüm
  bağlantısı hedefe gider ve tarayıcı geri gezinmesi konumu korur.
  Alt boşluk cihazın güvenli alanını hesaba katar. Formda odağa göre alt menü
  geri çekilir.
- Başlıktaki **İşlem** her genişlikte kayıt menüsünü açar. Günlük hareketler,
  ödeme ve alışveriş planı, borçlar ve birikimler ayrı başlıklarda görünür. **Ara ve keşfet** özellikleri göreve göre listeler. Tutar
  gizleme başlıktadır. Sistem, açık ve koyu tema seçimi masaüstü yan
  menüsünün altında ve mobilde Diğer panelindedir.
  [Özellik arama ve keşif](FEATURE_DISCOVERY.md)
- Kabuğun ana başlığı ve tarayıcı sayfa adı rota metaverisinden gelir.
  İçerik odağına atlama bağlantısı klavyeyle menüyü geçmeyi sağlar.
  Bölümlü ekranlarda `HubNav` etkin rotayı görünür biçimde işaretler ve
  sekmeleri dar görünümde birden fazla satıra yayabilir.
  Ödemeler'deki bütçe ve alışveriş araçları ile Analiz'deki Asistan, ilgili
  bölümün araç menüsünde yer alır. Etkin araç araç menüsünün adında görünür.

- `RelatedTasks` sayfanın sonunda iki ilgili hedef sunar. Hesaplar ve kartlarda işlemler kendi kapsamlarında açılır ve ek hedefler gizlenir. Bağlantılar kayıt oluşturmaz.
- Ortak kayıt formunda görünür zorunlu alanların boş olanları sayılır. İlk boş alana git düğmesi odağı taşır. Kaydın geçerliliği gönderimde ayrıca denetlenir.

## Ekran düzeni

Kredi kartlarında Kartlarım ve Toplu özet ayrıdır. Analizde Genel bakış, Harcamalar, Abonelikler ve Ay kapanışı konularından yalnız biri gösterilir. Aylık rapor Genel bakış içinde kalır. Kategori bağlantıları kart ve ay seçimini korur.


| Alan | Birincil içerik | Ayrıntıya geçiş |
| --- | --- | --- |
| Özet | Kayıtlı aylık harcama, kategoriler, cari ayın faturaları, nakit ve vadeler | Seçilen aya ait analiz, ilgili hesabın hareketleri, tam ödeme listesi |
| Hesaplar | Banka ve nakit hesapları, kredi kartları, bakiye ve ödenecek ekstre | Kaynağın hareketleri, cari ay kategori analizi, kart dökümleri |
| Ödemeler | Vade ve tahsilat görünümü, takvim, kayıtlı planlar | İlgili kayıt formu, gider grupları, planlama ve alışveriş araçları |
| Varlıklar | Varlıkların toplam değeri ve dağılımı | Maaş, Altın, Hisseler, Araçlar, varlık kayıtları |
| Kişiler / Krediler | Borç, alacak, yalnız takip kayıtları ve kredi taksitleri | Ödeme ve tahsilat kaydı, kişi geçmişi, kredi taksit planı |
| Analiz | Aylık durum ve ay kapanışı | Kategori ve hareket ayrıntısı, trendler, rapor, Asistan |
| Kontrol | Veri tutarlılığı bulguları | Onarım, Bakım, Kullanım |

Sayfa başında önce durum veya tutar, ardından o durum için yapılabilecek
işlem yer alır. Takvim ayı, ekstre dönemi ve cari aydaki vade bağlamı
tutara yakın gösterilir. Bir işlem başka ekranda yönetiliyorsa özet, seçimi
taşıyan bir bağlantıyla devam eder. Veri kapsamı, hata, bağlantı ve
doğrulanamayan tutar bilgileri görünür kalır.
[Özet mimarisi](DASHBOARD_ARCHITECTURE.md) ·
[Hesap ve kart mimarisi](CARDS_ARCHITECTURE.md)

### Kayıtları inceleme

- Varlık dağılımında tür satırı ilgili kayıtları, banka satırı hesapları açar. `category` filtresi ve arama birlikte çalışır. Toplu silme yalnız görünür kayıtları kullanır.
- Kayıtlı ödeme planlarında `method` filtresi elle ödenen kayıtlarla talimatları ayırır. Kapalı başlayan aylık özet her zaman tüm planları kapsar.
- Bütçe ve hedefler ekranı ay bütçesiyle açılır. Birikim hedefleri ve ayrılan para ayrı görünümlerdir. `#aylik-hedef` doğrudan hedeflere, `#kasa` ayrılan paraya gider. Tarayıcı geçmişi seçimi korur.

## Görsel sistem

- Açık temada soğuk gri zemin, koyu temada mürekkep yüzeyler ve her ikisinde
  mor ana eylem kullanılır. Tema seçimi sistem tercihini izleyebilir.
  `--page` ve `--raised` yüzeyi, `--ink` ailesi metni, `--line` ailesi
  ayrımı tanımlar. Bileşenler ortak CSS token'larına dayanır.
- Başlık metni, birincil tutar, bölüm başlığı ve yardımcı bilgi farklı
  tipografi kademelerindedir. `.serit-num` tabular rakam kullanır.
  Uzun adlar ve kritik bilgiler dar ekranda sarılır. `formatSeritParts` ve
  `formatSeritAmount` normal gösterimde kuruşu ve Türkçe ayraçları korur.
  Grafik ve takvimin dar etiketlerinde `formatCompactCurrency` kullanılır.
- Homojen kayıtlar `LineGroup` ve `LineRow` ile ayrılır. Bağımsız hesap,
  form, grafik veya görev alanında ortak kart yüzeyi kullanılır. İç ayrımlar
  çizgi veya zemin farkıyla yapılır. `ScreenHeader`, `SectionEyebrow`,
  `HeroNumber`, `BreakdownBar`, `TrendBars` ve `Delta` hazır sunum verisi
  alır.
- Başarı ve pozitif finans hareketi yeşil, dikkat kehribar, risk kırmızıdır.
  Durum rengi yanında metin veya ikon görünür. `SERIT_TEXT` ve
  `SERIT_FILL` okunur metinle grafik dolgusu için ayrı token kullanır.
  Lucide ikonları eylem veya durumla bağlantılıdır. Dekoratif ikonlar ekran
  okuyucudan gizlenir. İkon düğmeleri erişilebilir ad taşır.
- Tutar gizleme finansal metni, grafik açıklamasını ve tutardan türeyen
  hassas kullanım oranlarını kapsar. `useBalancePrivacy` ve
  `useSeritAmount` ortak biçimlendirme ve maskeyi sağlar.

## Formlar ve durumlar

- Kayıt formu neyin değişeceğini gösterir. Açma ve kaydetme eylemleri
  **Ödeme kaydet** ve **Ödemeyi kaydet** gibi ayrı adlandırılır.
  Tahsilat, transfer, geri alma ve geçmişe ait **Ödendi say** kendi
  eylemlerini taşır. Hesap etkisi mevcut finans kurallarına göre açıklanır.
- Ortak kayıt penceresinde gövde kayar ve kaydetme alanı okunur kalır.
  Doğrulama ilk hatalı alana odaklanır ve ilişkili hata metnini gösterir.
  Bekleyen işlem sürerken Escape/kapama isteği işlemi kesmez. Belirsiz
  kayıt sonucunda kullanıcı mevcut işlem kimliğiyle sonucu doğrulayabilir.
- `DeferredDetails` sorgu ve ikincil içeriği ilk açılışta kurar. Formun
  yerel durumu sonraki açılışlara taşınır. Görev bağlantısı gerektiğinde
  `FeatureSection` ile ilgili bölümü açıp odağa alır. Sıradan veri
  yenilenmesinde mevcut odak korunur.
- Yükleme, boş sonuç, doğrulama hatası ve eksik finans verisi kendi durum
  metnini kullanır. Doğrulanamayan tutar sıfır olarak sunulmaz. Uzun
  tutar ve kaydın kaynağı tam okunabilir kalır.
  [Kayıt ve gezinme doğrulaması](AUDIT_REMEDIATION_2026-11-09.md)

## Grafikler ve erişilebilirlik

- Grafik renklerini kategori anahtarına göre `buildVizColorMap` eşler.
  `--viz-*` kategori kimliği, semantik token'lar finansal durum içindir.
  Yatay kompozisyon `orderSlicesCanonically` ile renk yuvalarının komşuluk
  sırasını izler. Fazla kategoriler nötr `--viz-other` ya da Diğer alanını
  kullanır. Denetimde grafik zeminini de dikkate al.
- Grafik segmentleri görünür tutar ve etiketle desteklenir. Trend ekseni
  etiketi `chartUtils.xAxisLabels` ile sığan konumları seçer. Ayrıntılı
  `ChartTooltip` grafik sınırları içinde sarılır ve dokunmayla açılır.
  Seçili TL, gram veya USD birimi etiket, fark ve uç değerlerde tutarlıdır.
- Ortak hedef boyutu 44 px'tir. Komşu ikon düğmelerinin gerçek kutuları
  ayrı kalır. Dokunmatik cihazlar satır eylemlerine doğrudan ulaşabilir.
  Klavye odağı, açık/kapalı ve seçili durumlar görünürdür. Dekoratif
  hareketler `prefers-reduced-motion` tercihine uyar.
- 320, 390, 768 ve geniş masaüstü görünümünde yatay taşma, yanlış odak,
  uzun isimlerin kesilmesi, opak olmayan durum metni ve tutar hizası
  kontrol edilir. Açık ve koyu tema ile ödeme, iptal, arama ve bölüm
  bağlantısı senaryoları gözden geçirilir.
  [Ekran taraması](../tests/e2e/layout-viewport.spec.ts) ·
  [Sadeleştirme akışları](../tests/e2e/simplification.spec.ts)

## Tasarım kayıtları

[Güncel uçtan uca inceleme](UX_REDESIGN_2026-12-04.md) ·
[2–3 Aralık kullanım incelemesi](UX_USAGE_REVIEW_2026-12-02.md) ·
[Kasım görsel denetimi](VISUAL_UI_AUDIT_2026-11-08.md) ·
[Ekim renk ve mobil tasarımı](UI_SAPPHIRE_2026-10-16.md)

## Kişi ve kredi seçimi

Birden fazla kişi veya kredi varsa seçim menüsü hem özeti hem listeyi daraltır. Kişiler mevcut bakiye raporundaki gibi tam ada, krediler kayıt kimliğine göre ayrılır. Seçili görünümde kapanmış kayıtlar açık gösterilir. Arama yalnızca listeyi etkiler ve seçim değişince temizlenir.

## Günlük kullanım ve ayrıntılar

Ana sayfa mevcut harcanabilir tutardan günlük payı veya açığı ve ilk iki önceliği gösterir. Analiz soruları ilgili rapora veya birikim hedeflerine gider. Ayrıntılı analizde kart ve hesap seçimi, son hareketlerden kimliği bilinen defter satırlarını süzer. Kategori görünümü aynı harcama raporunu kullanır. Altında maliyet ve işlem geçmişi ayrı açılır. Bakım konularının doğrudan bağlantıları diğer bölümleri gizler. Sıfırlama yalnız tüm ayarlarda görünür.

Hızlı işlem menüsü ilgili forma yönlendirir. Kredi kartı harcamalarında tür ve durum tutardan önce seçilir. Provizyonlar yalnızca bekleyen kayıtlardan oluşur. Ödeme bağlantısı ve benzerlik bağımsızdır. Aynı kart, gün, açıklama ve tutardaki kayıtlar tek tek incelenir.
