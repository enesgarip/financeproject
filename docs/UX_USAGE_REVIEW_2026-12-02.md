# Kullanıma göre arayüz sadeleştirmesi — 2–3 Aralık 2026

## 3 Aralık — hesap/kart tasarımının devamı

Kullanıcı yeni Özet'i beğenip Hesaplar ve kartlara da aynı devamı istedi.
Liste ve detaylarda yuvarlatılmış yüzeyler, bakiye/ekstre önceliği ve ayrı
işlem alanları uygulandı. Geniş görünümde iki sütunlu liste, hesap bakiyesi
ile para hareketi düğmelerinin birlikte sunulması ve kartta ekstre/ödeme ile
yük/limitin ayrılması bu turun görsel yönüdür. Her kaynak kendi cari ay
kategorilerine bağlanır. Mevcut finans hesapları ve yazma yolları korunur.
Kaynak ve kabul: `docs/CARDS_ARCHITECTURE.md`.

Bu devamda `npm run verify` 2.005 test ve 16 guard ile geçti: %95,53 satır,
%86,14 branch, 0 production bağımlılık açığı, 1075,0/1167 kB gzip ve altı
edge tipi başarılı. Yeni tasarım/kaynağa özel kategori bağlantısı dört
genişlikte 4 senaryoyla, mevcut hesap/ödeme/gezinme/taşma davranışları
81 senaryoyla doğrulandı. 320/390/768/1440px sentetik ekran görüntülerinde
açık/koyu yüzeyler incelendi. Üretime yayın veya gerçek para hareketi yapılmadı.

## 3 Aralık — kullanıcının belirttiği günlük amaç

Kullanıcı sonraki tasarım turunda esas alışkanlığını aylık harcama tutarı,
kategori dağılımı ve fatura ödemelerini görmek olarak açıkladı. Renk temasını
beğendiğini, çizgisel düzen dahil tasarım kararlarını değiştirme yetkisini
verdi. Bu tercih, yalnız mevcut sayfa açılış sayılarına göre çıkarılan
önceliğin önüne geçer. Bu tur yeni üretim kullanım ölçümü yapmadı.

Özet bu amaçla aylık kayıtlı harcama/kategori yüzeyi ve cari ay fatura kartıyla
başlar; kapsam/risk uyarıları önce kalır. Nakit ve vadeler ikincil yüzeydedir.
Ay seçimi Analiz'e taşınır; fatura kartı kendi cari ay etiketini korur.
Görsel yön aynı palette yuvarlatılmış yüzeylerdir. Finansal kapsam ve kabul
senaryoları `docs/DASHBOARD_ARCHITECTURE.md` içinde tanımlıdır.

Bu paketin doğrulaması: 23 odak birim testi; toplam 2.004 test ve 16 guard
ile tam `npm run verify`; %95,53 satır/%86,14 branch kapsamı, 0 production
bağımlılık açığı, 1074,8/1167 kB gzip ve altı edge tipi. Yeni aylık Özet,
mevcut sadeleştirme ve hesap akışları birlikte 75 tarayıcı senaryosunda geçti.
Sentetik verilerle 320/390/768/1440px açık/koyu ekran görüntüleri incelendi;
üretim kayıtları kullanılmadı. Şema/RPC/ledger hesabı değişmedi.

## Kaynak ve sınır

Kullanıcı, üretimde bütün uygulamanın günlük kullanım açısından incelenmesini;
fazla tıklama, metin yoğunluğu ve az kullanılan araçların yarattığı karmaşanın
azaltılmasını istedi. Hangi özelliğin gereksiz olduğuna kullanım istatistikleriyle
karar verilmesini tercih etti.

Üretim taraması açık kullanıcı oturumunda yapıldı. Finans formu açıldı ancak
kaydedilmedi; para hareketi, silme, onaylama veya onarım yapılmadı. Gezinme kendi
kullanım olaylarını üretir. Aşağıdaki sayılar geniş turdan önce görülen rapordur;
inceleme sonrası sayılar aynı kalmaz. Kişisel tutarlar, isimler, hesap kimlikleri,
SMS içerikleri ve sohbet geçmişi bu rapora alınmadı.

Son 30 gün raporunda 19 aktif gün, 224 sayfa açılışı ve 9 tamamlanan işlem
vardı. Önceki dönemde veri yoktu. Sıfır açılış, özelliğin geçmişte hiç
kullanılmadığını veya silinebileceğini kanıtlamaz.

| Alan | Açılış / aktif gün |
| --- | --- |
| Özet | 87 / 19 |
| Hesaplar ve kartlar | 58 / 18 |
| Hesaplar ve nakit sekmesi | 59 / 18 |
| Kredi kartları sekmesi | 33 / 12 |
| Varlıklar | 18 / 9 |
| Krediler | 13 / 7 |
| Veri kontrolü | 13 / 6 |
| Kişiler | 10 / 5 |
| Provizyon dökümü | 10 / 6 |
| Dönem harcamaları | 9 / 5 |
| Ödemeler | 8 / 6 |
| Ekstreler / taksitler | Her biri 8 / 4 |
| Araçlar | 6 / 2 |
| Analiz | 4 / 2 |
| Altın | 2 / 2 |
| Gider grupları | 2 / 1 |
| Maaş / hisseler / ayrıntılı analiz | Her biri 1 / 1 |

Alınacaklar, Alsam mı?, Asistan, Bütçe ve hedefler, Bakım ve kart kategori
sekmesinde açılış kaydı yoktu. Bakım erişimi güvenlik/yedekleme için korunur.
Hedef ve yatırım ekranlarında mevcut kayıt bulunması da seyrek erişimin
verinin gereksiz olduğu anlamına gelmediğini gösterdi.

Ödeme/tahsilatta 16 form açılışı ve 6 tamamlanma, araç bakımında 2 tamamlanma,
transferde 1 tamamlanma vardı. Manuel harcamada 2 açılış ve 0 tamamlanma;
SMS otomasyonunda 100 başarılı kart ve 22 başarılı hesap yanıtı vardı.
Formun kaydetmeden kapanması tek başına kullanılabilirlik hatası kanıtı değildir.

## Üretimde incelenen kapsam

20 korumalı sayfa açıldı; hesap ayrıntısı/para girişi, kart ayrıntısı/provizyon,
kişisel tahsilat formu, harcama girişi, genel işlem menüsü ve 39 özellikli
arama paneli ayrıca incelendi. Özet ve hesap/kart başlangıcı 390 × 844 mobil
boyutta da gözlendi. Her sayfanın her alt durumunun fiziksel telefonda test
edildiği iddia edilmez. Üretim kayıtlarını değiştiren akışlar sentetik testtedir.

| Bölüm | Sayfalar |
| --- | --- |
| Günlük | `/`, `/kartlar` |
| Varlıklar | `/varliklar`, `/varliklar/maas`, `/varliklar/altin`, `/varliklar/borsa`, `/varliklar/araclar` |
| Borçlar | `/borclar/krediler`, `/borclar/kisiler` |
| Ödemeler | `/odemeler`, `/odemeler/hedefler`, `/odemeler/alsam-mi`, `/odemeler/liste`, `/odemeler/baglamlar` |
| Analiz | `/analiz`, `/analiz/detay`, `/analiz/asistan` |
| Kontrol | `/veri-sagligi`, `/veri-sagligi/islemler`, `/veri-sagligi/kullanim` |

## Bulgular ve uygulanan kararlar

| Bulgu | Günlük etkisi | Değişiklik |
| --- | --- | --- |
| Her sayfada ayrı tam genişlikte arama ve arka planlı okuma bandı | İçerik başlamadan dikey alan tükeniyor | Arama başlık satırına, okuma zamanı sakin tek satıra taşındı. Çevrimdışı uyarısı belirgin kaldı. |
| Hesap/kart seçimleri iki büyük tanıtım kutusu | Sık kullanılan liste aşağı itiliyor | Seçim, sayılı iki kompakt düğme oldu. |
| Limit ve uzun açıklamalar kartlardan önce | Kartı bulmak için kaydırma gerekiyor | Günlük dört borç dökümü açık erişimde kaldı; limit özeti ve tahmin liste sonuna taşındı. |
| İşlem takibi her hesap ekranının başında | Günlük bakiye listesine ek bir katman | Normal girişte liste sonuna taşındı; `tracking=1` görev bağlantısı başta açık kaldı. |
| Özet'te bakiye ve ekstre bağlantıları mobilde çok aşağıda | Durumu görmek için sayfa/sekme değiştirmek gerekiyor | İki tutarlı bağlantı ana rakamın hemen altında, yaklaşanlardan önce gösteriliyor. |
| Özet ayrıntılarının açık kalması cihazda kalıcı | Bir kez açılan 40 geçmiş kayıt sonraki girişleri de dolduruyor | Her sayfa açılışı sade başlıyor; aynı ziyaret içinde aç/kapat durum ve form koruması sürüyor. Kredi notu ayrıntılara alındı. |
| Kullanılmayan planlama araçları günlük ödemelerle aynı ağırlıkta | Her girişte yeni seçenekleri okumak gerekiyor | Bütçe/hedef, Alsam mı? ve Alınacaklar `Diğer araçlar` altında. Gider grupları doğrudan erişilebilir. |
| Ana menüde Plan, içerikte Ödemeler deniyor | Aynı alanın iki adı var | Ana menü ve keşif yolları Ödemeler olarak eşitlendi. |
| Tahsilat formunda hesap etkisi üç ayrı metinde tekrarlanıyor | Form gereğinden uzun | Hesap etkisi özetinde bir kez anlatılıyor; SMS uyarısı ve kısmi ödeme açıklaması korunuyor. |
| Provizyon satırında taksit kontrolleri sürekli açık | Çok işlemde aynı kontroller tekrar ediyor | Mevcut taksit bilgisi görünür, değiştirme gerektiğinde açılıyor. Kesinleştir/İptal doğrudan erişiliyor. Uzun açıklama kesilmiyor. |

Asistan diğer analiz araçlarına alındı. Varlıklar, maaş, altın, hisseler, araçlar,
krediler, kişiler, veri kontrolü ve yedekleme erişimleri korundu. Her şeyi tek
ekrana yığmak yerine günlük rakamlar ve eylemler önce, seyrek araçlar sonra
geliyor. Özellik veya kullanıcı kaydı silinmedi.

## 3 Aralık — gezinme ve görev önceliği

Kullanıcı gerekirse tasarım düzeninin değiştirilmesini de açıkça yetkilendirdi.
Bu devamda günlük gezinme Özet → Hesaplar → Ödemeler → Varlıklar oldu.
Kişiler, Krediler, Analiz ve Kontrol masaüstünde doğrudan ikincil grupta;
mobilde Diğer alt panelindedir. Kişilere ulaşmak için boş kredi listesinden
geçmek gerekmez. Mevcut adresler ve hub sekmeleri korunur.

SMS ağırlıklı kullanımda çok az kullanılan manuel harcama düğmesinin sürekli
bir bant kaplaması kaldırıldı. Alt bar tek satırdır; normal safe-area olmayan
ekranda 63px yer kaplar. Harcama, transfer ve planlama, her boyda başlıktaki
İşlem menüsünde bulunur. Manuel harcama bir menü seçimi gerektirir; bu, sürekli
ekran alanını geri almak için bilinçli kullanım önceliğidir. Mobil tema ve
çıkış Diğer'dedir. Gizlilik ve arama tek dokunuşla erişilebilir.

Diğer paneli ortak Escape/odak/scroll kilidi davranışını kullanır; rota değişimi
paneli kapatır. Escape kaynak sayfanın kaydırma konumunu korur; panelden yeni
sayfaya geçildiğinde scroll kilidi çözüldükten sonra hedef baştan gösterilir.
Kısa masaüstü penceresinde rail kaydırılabilir. Kart seçilince
son hareketler doğrudan açılır; döküm yine kapatılabilir. Banka hareketleri,
IBAN/notların önüne; masaüstü yaklaşan vadeler hesap açıklamalarının önüne
alındı. Finansal hesap veya yazma yolu değişmedi.

Yeni kabul: alt bar yüksekliği ve dört hedefin sırası, Diğer'den doğrudan
Kişiler, klavye odağı/Escape, body kilidinin çözülmesi, kaynak/hedef kaydırma
konumu, başlıktan manuel harcama ve varsayılan dönem panelinin kapatılabilmesi.
112 senaryoluk tam tarayıcı taraması geçti. Son scroll koruması ve 768px ek
genişliğiyle 320/390/768/1280px için 7 odak senaryosu tekrar geçti.
Son kaynakta `npm run verify`: 1.986 test, 16 guard; satır %95,50 ve branch
%85,99 kapsamı, 0 production bağımlılık açığı, build, 1071,0 / 1167 kB bundle
ve altı edge fonksiyonunun tip kontrolü başarılı.

## İlk paketin kabul ve doğrulaması

- `tests/e2e/simplification.spec.ts`: 320/390/1280 px günlük ilk görünüm,
  hesap/kartın görünür alanda başlaması, arama/Escape/odak, isteğe bağlı araçların
  erişimi, eski ayrıntı tercihine rağmen sade açılış; 20 sayfada mobil yükleme,
  taşma ve sayfa hatası kontrolü; ekran görüntüleri test çıktı klasöründe.
- `tests/e2e/accounts-flow.spec.ts`: limit hesapları, gizlilik, dört döküm,
  doğrudan ekstre kaydı ve hesap hareketleri.
- `tests/e2e/activity-tracking.spec.ts`: doğrudan hikâye bağlantısı ve takip.
- `CardsPage.summary.test.tsx`, `CardsPage.statements.test.tsx`,
  `CardsPage.navigation.test.tsx`, `featureDiscovery.test.ts`: 30 test geçti.
- `npm run verify`: 194 dosyada 1.985 test ve 16 guard geçti. Kapsam:
  satır %95,50, branch %85,99. Production dependency audit: 0 açık.
  Build, toplam 1070,9 / 1167 kB gzip bütçesi ve altı edge fonksiyonunun
  Deno tip kontrolü geçti.
- Son React Router sürümüyle 109 tarayıcı senaryosu geçti: sadeleştirme,
  hesap akışları, işlem takibi, form/iptal ve 320/390/1280 px sayfa grupları.
  20 sayfalık ek mobil tur, kabuk başlığıyla yetinmeden gerçek panel metnini
  bekleyerek tekrar geçti; kullanım raporu geçerli sentetik boş rapor aldı.
- `npm ci --dry-run --ignore-scripts --no-fund --no-audit` lockfile uyumunu
  doğruladı; mevcut platform/libc metaverisi korundu. `git diff --check` temiz.
- Kapanış tekrarında Vitest coverage geçici dosyasında bir `ENOENT` oluştu;
  aynı son kaynakla yeniden çalıştırılan tam `npm run verify` başarılı bitti.

Şema, RPC, hesap/borç/ledger hesabı ve ödeme tekrar güvenliği değişmedi.
İlk inceleme üretime yazmadan tamamlandı. 3 Aralık'ta kullanıcı canlıya almayı
açıkça yetkilendirdi; yayın PR ve mevcut `main` deploy hattı üzerinden yapılır.

Kalite kapısında mevcut `react-router` 8.3.1 sürümü production audit'ini
durdurdu. Aynı ana sürümde 8.5.3'e güncellendi. Düzeltme tabanı 8.5.1'dir:
[React Router güvenlik duyurusu](https://github.com/advisories/GHSA-qhgm-jj2j-75wj).
Bu bulgu uygulamanın fiilen istismar edildiği anlamına gelmez. Tam bağımlılık
denetimi geliştirme araçlarında da mevcut bulgular bildirdi; bu çalışma
deponun bütün geliştirme bağımlılıklarını güncelleyen bir bakım değildir.
