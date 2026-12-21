# Günlük işlem takibi ve otomasyonlar

## Kullanımdaki akış

Bugün ekranındaki zil açık konuları gösterir. [İşlem takibi](https://financeproject-kappa.vercel.app/kartlar?tracking=1) aynı inceleme kararlarını, ekstre farklarını, otomasyon geçmişini, iadeleri ve geçen ayın kart kontrolünü gösterir. Taksitli alışveriş aylık alışveriş özetinde toplam bedeliyle, ekstre dökümünde o döneme bağlı taksitle yer alır. Hesaplama ve uyarı sınırları [veri sağlığı rehberinde](DATA_HEALTH_ARCHITECTURE.md).

## İlk sürümün tarihçesi


28 Kasım 2026: kullanıcı tüm önerileri ve doğrulama sonrası PR üzerinden canlı
yayını onayladı. Uygulama planı:

1. Özet'te son incelenen okumadan sonraki değişiklikler; Hesaplar'da kaynağı,
   plan eşleşmesini ve gerçek ekstre kanıtını gösteren işlem hikâyesi.
2. Ödeme öncesi kalan/son kayıt/hesap etkisi özeti; cihazlar arasında kalıcı
   işlem inceleme durumları ve haftalık kontrolün kaldığı adım.
3. Gerçek açık ekstre ve kişisel borç vadeleri, beklenen otomatik hareketin
   görülmemesi, kullanıcı onaylı iade eşleştirme ve bakiye değişimi dökümü.
4. Saf kurallar, gerçek PostgreSQL sahiplik/tekrar/yedek testleri, mobil akış,
   `npm run verify`, PR CI ve üretim yayını/doğrulama.

Finansal kaynaklar mevcut ledger, ekstre ödemeleri ve kanonik yükümlülük
projeksiyonlarıdır. İnceleme, erteleme, iade takibi ve eşleştirme yalnız takip
bilgisidir; hesap bakiyesini, kart borcunu veya ödeme durumunu değiştirmez.
Benzer tutarlı bir hareket kesin iade kanıtı değildir; kullanıcı onayı gerekir.
Bildirimler mevcut tür tercihlerini, sessiz saat ve tekil teslim yolunu kullanır.

## Okuma ve inceleme sözleşmesi

`fetch_activity_tracking` aynı PostgreSQL okumasında sunucu zamanı, hesap
bakiyeleri, son kontrol, inceleme/iade durumu ve son 90 günde **eklenen** defter
olaylarını döndürür. Yeni kart/geçmiş satırları checkpoint'ten sonra eklenen
kayıtlardır; geri tarihli giriş kaybolmaz. Hareket/geçmiş sayaçları aynı işleme
ait olabilir; birbirine eklenmez.

`acknowledge_activity` yalnız **Bu okumayı gördüm / Değişiklik takibini başlat**
eylemiyle çağrılır; girişte otomatik yazılmaz. Eski cihaz yanıtı kontrolü geriye
taşıyamaz. Önceki fotoğraf 90 günden eskiyse bakiye açıklaması üretilmez;
kullanıcı yeni başlangıç kaydeder. Açıklanamayan fark otomatik düzeltilmez.
Bu karşılaştırma bankadaki gerçek bakiyeyi kanıtlamaz.

`activity_reviews` konu anahtarı + kanıt parmak izi saklar. Kanıt değişince konu
görünür; erteleme bitiş anında açılır. Çözüldü finansal onarım değildir.
Eski tarayıcıya özgü onaylar kalıcı onay sayılmaz; ilk kullanımda konu yeniden
görülebilir. Özet'in konu özeti aynı kayıt düzeyindeki durumları kullanır.

Kuyruk: gerçek açık ekstre kalanı, vadeli kişisel borç/alacak, SMS hatası,
dövizli SMS, son 90 günlük boş/Diğer kategorisi, açık/bayat banka kontrolü,
hafif veri bulgusu, aktif abonelik adayı, beklenen hareket ve iade.
Vadesiz kayda tarih, döviz borcuna kesin TL uydurulmaz. Kaynak hatası görünür;
haftalık kontrol eksik kaynakla tamamlanamaz. Haftalık adımların parmak izi
değişirse yalnız ilgili adım yeniden açılır.

İşlem hikâyesi kaynak, provizyon/iptal, aktif plan bağlantısı ve ekstre
arşivini kullanır. Plan eşleşmesi ekstrenin ödendiği anlamına gelmez. Bankayla
aynı ekstre toplamı satır satır doğrulama değildir. Geri alınan plan bağlantısı
aktif gösterilmez.

## İade ve yedek

`track_expense_refund` aynı harcamaya tek takip açar; tutar harcamayı aşamaz.
Son 90 günde eklenen, harcama gününden sonraki aynı tutarlı pozitif hesap girişi
veya aynı kartın kredi olayı yalnız **adaydır**. Kullanıcı gerçek banka
hareketini kontrol edip **Bu hareketin iade olduğunu onayla** der. Bir olay iki
iadede kullanılamaz. RPC sahiplik/tutar/tarih/yön/kartı kontrol eder;
açılış/düzeltme giriş sayılmaz. Kısmi iadede beklenen tutar ayrı girilir;
çok parçalı iade dağıtımı bu sürümde yoktur. Hiçbir takip para yazmaz.

`activity_reviews` ve `refund_tracking` JSON yedeğe dahildir. Checkpoint ve
bakiye fotoğrafı restore edilmez. Ledger kimlikleri yeniden doğduğundan eski
eşleşmiş iade **waiting** olur; kapatılmış beklenti korunur. Reset üç takip
tablosunu da kendi kullanıcısı için temizler. RLS + açık grant; yazma yalnız
sahiplik kontrollü RPC'lerdedir.

## Bildirimler ve kabul

`trackingRules.ts` İstanbul takvim gününü ve aylık oluşumu UI/edge arasında
paylaşır. Gerçek açık ekstre kalanı >0 ise 3 gün kala, vade günü ve gecikme
için sabit kaynak/vade/aşama anahtarları üretilir. Tam ödeme adayı kaldırır;
kısmi ödeme kalanla devam eder. Kişisel borç bildirimi açık **borç_aldım**
kaydına aittir; alacak uygulama içi takiptedir.

Beklenen banka otomatik planının 2–14 gün önceki oluşumuna ait ödeme kanıtı
yoksa inceleme önerilir; eksik SMS ihtimali belirtilir. Ödeme durumu değişmez.
Güncel kanıtla incelenen konu tekrar aday olmaz. İade tarihi geçtiğinde sabit
olay üretilir; matched/cancelled takip aday olmaz. Bildirim metni kişi/tutar
içermez. Mevcut `payments_enabled` / `statements_enabled`, sessiz saat,
lease/retry/belirsiz teslim ve DB claim tercih kontrolü korunur. Mevcut haftalık
özet ikinci kez kurulmaz.

Dosyalar: `utils/activityTracking.ts` ve testi,
`data/repositories/activityTrackingRepo.ts`, `app/useActivityTracking.ts`,
`components/finance/ActivityTrackingPanel.tsx`, `RefundTrackingPanel.tsx`,
`PaymentContextSummary.tsx`; migration `20261128210000_activity_tracking.sql`.

Kabul: `supabase/tests/activity_tracking.sql` sahiplik, grant, tekrar,
monoton kontrol, finansal etkisizlik, yedek/reset/restore ve claim tercihini;
`tests/e2e/activity-tracking.spec.ts` 320px hikâye/iade/haftalık ilerleme,
yeniden yükleme, taşma ve başarısız kontrolün başarı gösterilmemesini;
`tests/edge/pushAutomation.test.ts` kısmi/tam ekstre ve eksik ödeme kanıtını
doğrular. Yayın kapısı `npm run verify`, seed + tüm SQL, DB lint, mobil/ödeme
akışları ve PR CI'dır. Üretim mevcut main deploy hattıyla yayımlanır; giriş
ve kritik ödeme bozulursa otomatik rollback/önceki edge sürümüne dönüş.
Takip tabloları geri almada düşürülmez.

29 Kasım yerel kabul: `npm run verify` 1.985 test / 16 guard ile geçti;
bundle 1072,5 / 1167 kB, production audit 0 açık, altı edge tipi temiz.
65/65 SQL, temiz DB lint ve gerçek dump/restore geçti. Mobil/hesap/ödeme
kümesinin 61 senaryosu ilk koşuda geçti; çevrimdışı yükleme düzeltmesi ve
grafik kontrolü dahil altı hedefli senaryo tekrar geçti. Gerçek yerel demo
girişi → checkpoint/inceleme RPC'si → PostgreSQL → yenileme akışı doğrulandı.
