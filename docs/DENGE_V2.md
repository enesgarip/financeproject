# Denge V2

## Günlük işlemler ve aylık özet

Bugün → Bugünü düzenle bölümünde **Aylık özet** ve **Faturalar** iki favoriden birine atanabilir. Bağlantılar aylık harcamalara veya faturalara kaydırıp ilgili bölüme odaklanır. Mevcut seçimler değişmez.

Hareketler'de **Listeyi yenile** hesap ve kart defterleri ile işlem geçmişini birlikte tazeler. Gün ve ay İstanbul saatine göre belirlenir. Nakit giriş ve çıkışları kart borcu artış ve azalışlarından ayrı filtrelenir. Arama, menü gibi Türkçe harflerin düz yazımını da tanır. Bu kolaylık finansal eşleştirmeye uygulanmaz. Kart döngüsü bağlantısı açık sayfada da hedefi açar. Menüde Enter ile geçiş, tıklamayla aynı taslak korumasından geçer.

Öneriden kod değişikliği hazırlamak için [Codex görevleri ve gizlilik sınırları](DEVELOPMENT_AGENT.md) rehberini kullan.

## Bildirim merkezi

Bugün → zil → [Finansal kontrol](https://financeproject-kappa.vercel.app/?bolum=bildirim). Hareketler, vadeler ve hesaplar arasında geçiş yap. İlk dört açık konu öncelik sırasındadır. İncelenenleri yönet bağlantısından geçmiş kararı yeniden açabilirsin. Geliştirme sekmesinde öneri seç veya kendi fikrini yaz. Taslağı kaydetmeden sayfadan ayrılırsan metin kaybolabilir.

[İşlem takibi](ACTIVITY_TRACKING.md) ekstre farklarını, otomasyon geçmişini ve aylık kontrolü içerir. [Veri sağlığı](DATA_HEALTH_ARCHITECTURE.md) kurtarma ve çevrimdışı sıranın sınırlarını anlatır.


## Hesaplarım kartları

Uzun kart adları kendi sütununda satıra bölünür. Dar kartlarda borç ayrı satırda gösterilir. Borç ve kalan limit tutarları sağa hizalanır.

## Canlı kullanım ve geri dönüş

[Uygulamayı aç](https://financeproject-kappa.vercel.app/). Üretim derlemesi varsayılan olarak V2 ile açılır. Ana ekran ve PWA için ayrı bir önizleme adresi gerekmez. Aynı Supabase hesabı ve kayıtları kullanılır. Eski adreslerdeki `v2=1` seçimi sekmeye uygulanır ve parametre temizlenir. Diğer parametreler ile bölüm bağlantıları korunur.

Bugün ve Bildirimler ekranlarındaki provizyon önerisi, Hesaplarım ve menüyle aynı bekleyen provizyon listesini açar. Ekstreler ve taksitler ayrı dökümlere gider. Veri sağlığında hesap hareketleri banka hesaplarına, taksit planı uyarıları taksit dökümüne yönlendirir.

Üretimde eski arayüz seçimi ve `v2=0` bağlantıları da V2 açar. Masaüstünde menü onay penceresi gibi ekranın ortasında açılır. Menü açıkken arka plan bulanıklaşır. Saydamlığı azaltma tercihi algılandığında yalnızca kararır. Menü kaydırıldığında başlık ve arama görünür kalır. Telefonda alttan açılır. Menüde Sistem, Açık ve Koyu tema tercihleri korunur. Yerel geliştirmede klasik arayüz testleri için `/?v2=0` kullanılabilir.

## Gezinti ve kaydırma denetimi

| Bulgu | Beklenen davranış |
| --- | --- |
| Masaüstünde menü açılırken sayfa genişliğinin değişmesi | Uzun ve kısa sayfada başlık aynı yerde kalır. Menü pencerenin ortasında açılır. Escape önce aramayı temizler, sonra menüyü kapatır. |
| Sonuçlar azalınca arama kutusunun yer değiştirmesi | Menü yüksekliği, kaydırma alanı ve temizleme düğmesinin yeri korunur. |
| 320 pikselde yatay taşma ve satır oklarında hizasızlık | Sayfa kullanılabilir genişliğe sığar. Ok sütunu simgeyi kapsar. |
| Eski yer imlerinin seçimi kaybetmesi | Kart, döküm ve bölüm hedefi korunur. Eski servet adresi varlık dağılımını ve enflasyonu açar. |
| Geçmiş ve inceleme kısayollarının ek adım gerektirmesi | Kredi notu geçmişi Findeks bölümünü açar. İncelenenleri yönet bağlantısı ilgili listeyi önceki kararlarla gösterir. |
| Menüde bulunan araçların aramada eksik olması | [Yedi kısayol](FEATURE_DISCOVERY.md) arama ve favorilerden açılır. |
| Giriş ekranında eski sekme başlığı ve güncellenmeyen tema | Giriş ve kayıt başlığı seçimi izler. Sistem teması ve diğer sekmedeki tercih değişikliği uygulanır. |

Sentetik verili kabul testleri `tests/e2e/v2-scroll.spec.ts`, `tests/e2e/v2-navigation.spec.ts` ve `tests/e2e/v2-routes.spec.ts` dosyalarındadır. Kaydırma testi Chromium’un masaüstü çubuğunu görünür tutar.

## Yayın denetimi

Ana dalın yayın akışı hazırlanan sürümü canlıya taşır ve giriş ekranını yeni bir Chrome oturumunda denetler. V2 açılmazsa önceki üretim sürümüne geri döner. Geçişte başarılı kontrolden sonra yalnızca Denge geliştirme dallarına bağlı dört Vercel önizleme takma adı kaldırılır. Dağıtım kayıtları, canlı alan adı ve geri dönüş sürümü korunur. Takma adları kaldırma hataları yayın günlüğünde ayrı uyarı olarak görünür.

## Kullanım incelemesi

Önceki düzende hareketlere erişim analiz araçlarının içindeydi. Günlük karar, aylık rapor ve banka karşılaştırması tek uzun sayfayı paylaşıyordu. Kartların yanında kişisel borçlara ve kredilere ulaşmak ayrı menü gerektiriyordu. Yeni yapıda her bölümün ilk sorusu ve devam yolu ayrıdır.

| Bölüm | İlk karar | Ayrıntılar |
| --- | --- | --- |
| Bugün | Ay sonunda ne kalacak, önce neye bakmalıyım? | Nakit hesabı, günlük pay, yaklaşan ödeme, son kayıtlar, mutabakat |
| Hesaplarım | Hangi hesap veya kart? | Hesap hareketleri, transfer, kart dökümü, provizyon, taksit, kredi, kişi borcu |
| Hareketler | Hangi işlem? | Ay, kaynak, açıklama, kategori, iadeler, gider grupları, arama ve dışa aktarma |
| Planım | Ne zaman ödeyeceğim? | 30 günlük vade seçimi, ödeme ve tahsilat, maaş, abonelik, bütçe, kasa, hedef, alışveriş |
| Portföyüm | Varlıklarım nasıl dağılmış? | Banka, varlık türü, altın, hisse, araç, net değer ve enflasyon |
| Bildirimler | Neyi kontrol etmeliyim? | Dövizli SMS, veri kontrolü, provizyon, işlem takibi, tercihler |
| Menü | Hangi araca ihtiyacım var? | Analiz, asistan, bakım, kullanım, tema, çıkış |

## Tasarım ve uygulama

930 piksele kadar sabit alt gezinme, daha geniş ekranlarda sol menü kullanılır. İçerik 1140 pikselden sonra iki sütuna ayrılır. V2 renkleri ve yüzeyleri `src/v2/v2.css` içinde tanımlıdır. Sayfa seçimi gerçek URL ve tarayıcı geçmişini kullanır. Üst menü, arama ve bildirimler tüm ana bölümlerde erişilebilirdir. Klasik bölüm bağlantıları ve ödeme çekmecesi korunur.

`DashboardPage` finansal hesapları ve veri durumlarını yönetir. `Workspace` özetleri gösterir. `Timeline` son hesap ve kart olaylarını işlem geçmişiyle birlikte sunar. Kaynak başına 200 defter kaydı sınırı gösterilir. Harcama akışı hesap seçimi, bilgi girişi ve kayıt öncesi onaydan oluşur. Onaydan dönmek veri yazmaz. Banka hareketleri, finansal hesaplar, SMS eşleştirme ve veritabanı sözleşmeleri değişmez.

## Kabul ve yayın

Sentetik veriyle 320, 390 ve 1366 pikselde gezinme, tutar gizleme ve bildirim geçişleri denenir. Ayrı senaryolar vade, arama, harcama onayından dönme, kaydedilmemiş form koruması ve tema menüsünü kapsar. Mevcut sayfalar için mobil taşma kontrolü sürer. Kontrollü yayından önce önizlemede günlük işlemler gözden geçirilir.

## Örnek verilerle önizleme

![Masaüstünde Bugün](screenshots/v2/desktop.png)

| Bugün | Hesaplarım | Hareketler |
| --- | --- | --- |
| ![Bugün](screenshots/v2/today.png) | ![Hesaplarım](screenshots/v2/accounts.png) | ![Hareketler](screenshots/v2/activity.png) |

| Planım | Portföyüm | İşlem onayı |
| --- | --- | --- |
| ![Planım](screenshots/v2/plan.png) | ![Portföyüm](screenshots/v2/portfolio.png) | ![Onay](screenshots/v2/confirmation.png) |

![Dar ekranda koyu tema](screenshots/v2/dark.png)

## Günlük görünüm

Bugün ekranındaki ana gösterge tercihi cihazda `denge.today.metric` altında saklanır. Tutar kaydedilmez. Açık veya eksik hesap varsa günlük pay seçeneği ay sonu durumuna döner. Kartın açılan ayrıntıları mevcut limit grubu ve ekstre hesaplarını kullanır.

Takvim bugün ile 30 gün sonrasını kapsar. Seçilen günün tahmini, bugünkü nakde o gün dahil takvimdeki yönlü nakit etkilerinin kuruş hassasiyetiyle eklenmesidir. Sadece takvimdeki hareketleri kapsar. Kayıt dışı harcamalar tahmine dahil edilmez. Kartla yapılan ödemenin nakit etkisi sıfır ise tutar ikinci kez düşülmez. Bu tahmin harcanabilir tutardan farklıdır.

Dağılım banka hesapları ile kayıtlı varlıkları birlikte gösterir. Negatif bileşen veya gizlilik modunda pasta grafiği gösterilmez. Gerçek değerler Varlık kayıtları içinde incelenebilir. Hareketlerde yön, hesap ve ay seçimleri Filtreler altındadır.

## Ekranların yeri

Alt çubuk ve sol menü beş ana bölümü açar. Menü ve tercihler içindeki ekran dizininde bir defada tek bölüm açılır. Ekranın üstündeki ok bağlı olduğu bölüme gider. Tarayıcının geri komutu önceki adresi izler.

| Bölüm | İçerik |
| --- | --- |
| Bugün | Günlük göstergeler, aylık özet ve bildirimler |
| Hesaplarım | Bankalar, kartlar, ekstre, taksit, provizyon, kredi ve kişisel borçlar |
| Hareketler | İşlem listesi, iadeler, gider grupları, geçmiş, mutabakat, analiz ve raporlar |
| Planım | Nakit akışı, takvim, ödemeler, maaş, bütçe, hedef ve alışveriş |
| Portföyüm | Varlık kayıtları, altın, hisse, araç ve enflasyon karşılaştırması |
| Araçlar | Asistan, veri kontrolü, bakım ve kullanım istatistikleri |

Klasik bağlantılar korunur. Menü, seçili bölüm ve arama dizini V2'de `src/v2/navigation.ts` eşlemesini kullanır. Araçlarda ana sekme seçilmez, üst ok Bugün'e gider.

![Mobil ekran dizini](screenshots/v2/menu.png)

## Hareket listesine dönüş

Bugün içindeki bir son işlem, Hareketler sayfasında kendi satırını açar. Defter satırındaki “Kaynağa git” ile açılan hesabın üst oku listeye geri döner. Doğrudan açılan hesap için normal bölüm oku korunur. Listeye yeni bir bağlantıdan gitmek temiz bir görünüm açar.

Son 12 liste görünümü oturumdaki kullanıcıya bağlı arayüz belleğinde tutulur. Arama, yön, hesap, ay, açık satır, filtre paneli, görünür satır sayısı ve kaydırma konumu tarayıcı geçmişindeki sayfa anahtarıyla eşleşir. Yenileme ve çıkış belleği temizler. Arama metni URL veya kalıcı depolamaya yazılmaz.

Tümü görünümü geçmişle çakışan otomatik satırları tekilleştirir. Bir defter veya hesap seçildiğinde ilgili defter kayıtları doğrudan gösterilir. Bu bir görüntüleme kuralıdır, kayıtları değiştirmez.

## Kaydetmeden önce

Boş ve isteğe bağlı not alanları Not ekle altında açılır. Ortak kayıt formu doğrulamadan sonra yeni kaydın doldurulan alanlarını, düzenlemede ise değişen görünür alanların eski ve yeni değerlerini gösterir. Düzenle ile forma dönülebilir. Silme onayı satırın başlığını, alt başlığını ve ilk iki ayrıntısını gösterir. Hisse silme gibi özel uyarılar korunur.

Ortak ödeme ekranında kaynak, tutar, desteklenen işlemlerde ödeme tarihi ve bakiye etkisi kontrol edilir. Kart ödemesinde SMS eşleşmesi henüz aranıyorsa işlem bekler. SMS kontrolü başarısızsa kullanıcıya hesap geçmişini kontrol etmesi hatırlatılır. Belirsiz sonuç için mevcut makbuzu doğrulama akışı devam eder.

| Değişiklikler | Ödeme kontrolü |
| --- | --- |
| ![Maaş düzenleme](screenshots/v2/edit.png) | ![Fatura ödemesi](screenshots/v2/payment.png) |

## İlk kullanım ve geri bildirim

İlk yanıt beklenirken örnek tutar gösterilmez. Yeni profilde Bugün ekranı ilk hesap, gelir, ödeme ve varlık adımlarını sunar. Özet güncellenemezse son başarılı okumaya ait olduğu belirtilir. Hareketler ekranında kart ve hesap kaynakları ayrı değerlendirilir. Yeniden denerken arama ve önceki sonuçlar korunur.

Ortak formda kayıt tamamlandığında ilgili bölüme dönüş, ödeme veya tahsilat doğrulandığında Hareketler bağlantısı sunulur. Geçiş kullanıcıya bırakılır.

| İlk açılış | Kart hareketleri alınamadığında |
| --- | --- |
| ![Yeni profil](screenshots/v2/welcome.png) | ![Hareketleri yeniden deneme](screenshots/v2/retry.png) |

## Uzun listeler, arama ve geri alma

Hesaplarım ekranında ilk üç hesap ve ilk üç kart görünür. Kalanlar kendi listesinden açılır. Menüde bölüm veya ekran adı aranabilir. Örneğin `maas` araması Planım altındaki Maaş ve gelir ekranını bulur. Tek sonuçta Enter ekranı açar. Escape önce dolu aramayı temizler, ardından menüyü kapatır.

Hareketler içinde Temizle seçili kaynağı korur. Geri al önceki aramayı, yönü, hesabı, ayı ve açık ayrıntıyı geri getirir. Başka bir filtre veya kaynak seçilince bu seçenek kalkar. Finansal kayıtlar değişmez.

![Koyu temada ekran arama](screenshots/v2/screen-search.png)

## Denge simgesi ve paylaşım

Klasik görünüm ve V2 aynı uygulama simgesini kullanır. Ana kaynak `public/icon.svg` dosyasıdır. Güncellemede 180 piksel Apple, 192 ve 512 piksel PWA simgelerini, 1200 × 630 paylaşım görselini ve simge sürümünü birlikte kontrol et. Sürüm AppMark, HTML, manifest ve servis çalışanında aynı olmalıdır. Paylaşım kartında kişisel kayıt bulunmaz.

![Denge paylaşım kartı](../public/denge-share.png)

## Dokunmatik kullanım ve ödeme güvenliği

Ödeme önizlemesinde banka hesabı etkileniyorsa tahmini yeni bakiye gösterilir. Çevrimdışı onayda istek gönderilmez. Yanıt alınamadığında pencereyi kapatmak ödemeyi iptal etmez. Desteklenen işlemlerde ilk ödeme günü, hesap ve tutar doğrulama sırasında sabit kalır. Aynı işlem kimliğiyle sonuç alındığında bildirim doğrulama yapıldığını belirtir.

Mobil senaryolar sentetik hesaplarla çalışır. Daraltılmış ekran klavye için ayrılan alanı temsil eder. Telefonun kendi klavyesi, ana ekrana kurulum ve gerçek banka bakiyesi bu testin kapsamına girmez.

![Banka hesabından ödeme önizlemesi](screenshots/v2/balance.png)

## Bugün ve dönem karşılaştırması

Bugün → Bugünü düzenle ile iki favori seçilebilir. Aynı favori seçildiğinde bağlantılar yer değiştirir. İşlem ekle her zaman erişilebilir. Son işlemler ve Genel durum ayrı ayrı gizlenebilir. Bu tercihler cihazdaki kullanıcıya göre saklanır. Kullanıcı tutarları tercihlere yazılmaz.

Bugün ve takip eden yedi günün tahmini gün sonu nakit bakiyesi eksiye iniyorsa ilk tarih Planım ekranına bağlanır. Eksik, güncel olmayan veya gizli bakiyede bu öneri gösterilmez. Özet, yaklaşan hareketler listesinde zaten görünen maaşı tekrarlamaz.

Hareketler → Dönem karşılaştırması veya Bugün → Raporlar ve geçmiş üzerinden iki takvim ayı karşılaştırılır. Aynı günler kısa ayın son gününü aşmaz. Son iki tam ay seçeneği farklı uzunluktaki ayların tamamını kapsar. Kayıtsız dönem sıfır kabul edilmez. Öneri yalnızca iki dönemde de kaydı olan kategorilerdeki artışa dayanır. Daha az harcama otomatik olarak birikim sayılmaz.

Net değer grafiği seçilen aralığın ilk ve son kaydını tarihleriyle verir. Bu fark yatırım getirisi değildir. Gizlilik açıkken grafikler ve öneriler gizlenir. Düğme ve grafik hareketleri cihazın azaltılmış hareket tercihini izler.

| Ana ekran tercihleri | Dönem karşılaştırması |
| --- | --- |
| ![Favoriler](screenshots/v2/favorites.png) | ![Harcama ve net değer](screenshots/v2/comparison.png) |

Hesaplarım → Kredi kartları bölümünde son 90 günün (bugün dahil) pozitif tutarlı, kesinleşmiş harcama kayıtları sayılır. Her kayıt taksit sayısından bağımsız olarak bir kez sayılır. Eşitlikte mevcut kart sırası korunur. İlk üç kart doğrudan görünür.

## Para yönü

Planım takviminde yeşil + giriş, kırmızı − çıkış, mavi K ise karta yansıyacak tutarı belirtir. Aynı güne denk gelen yönler ayrı görünür. Bugün ve Hareketler listelerinde yön bilgisi olan tutarlar etiketlidir. Kart defterinde işaret borcun değişimini gösterir. Borç azalması hesaba para girişi sayılmaz. Yönü belirsiz hareketlerde işaret yoktur.
