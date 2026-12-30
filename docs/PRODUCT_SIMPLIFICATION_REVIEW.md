# Denge · Günlük işleri kısaltma incelemesi

**Karar özeti.** Telefonda en çok kaydırma gerektiren iş bu ayın market harcamasını bulmak. İkinci fırsat, Hesaplarım’da ekstre tutarını gösteren satıra aynı ekstrenin son ödeme gününü eklemek. Günlük harcama payı açılışta zaten görünüyor. Ödemede ise adım sayısından önce, vadesi yaklaşan kaydın adı ile eylemini ilk ekranda birlikte göstermek daha değerli.

## Nasıl ölçüldü?

Güncel [main `786c3af`](https://github.com/enesgarip/financeproject/commit/786c3af93c78edb7486d6f1f92a22410cc804c9e) üzerinde çalışan Denge V2, Chromium ve Türkçe/İstanbul ayarları kullanıldı. Önce **390 × 844 px** dokunmatik telefon emülasyonunda, sonra ayrı tarayıcı oturumunda **1440 × 900 px** masaüstünde aynı beş iş aynı sırayla denendi. Her iş Bugün’den ve aynı başlangıç kayıtlarından başlatıldı. Uygulama, projenin Playwright düzeninde V2 açık olarak çalıştırıldı. Ölçümler gerçek cihaz performansı veya kullanıcı süresi ölçümü değildir.

Test tarihi 26 Ekim 2026. İki banka hesabında toplam 25.000 ₺, kartta 3.750 ₺ toplam borç ve 2.500 ₺ ekstre borcu, 28 Ekim’de 100 ₺ aidat var. Market için Ekim’e ait kesinleşmiş 450 + 800 ₺, Eylül’e ait 180 ₺ ve bekleyen 320 ₺ provizyon kullanıldı. Geçmişte aranan 275 ₺ tutarlı işlem, Bugün’deki son dört kaydın dışında. Ödeme isteği ve yanıtı sentetik. Her genişlikteki sonuç ayrı kontrol edildi. [Tarayıcı koşusu](https://github.com/enesgarip/financeproject/actions/runs/52166321470) · [Kullanılan deneme](https://github.com/enesgarip/financeproject/blob/3410ee8e68cc1ca985a49ce85406a6528d67fc43/tests/e2e/product-simplification-review.spec.ts)

**Sayım.** Bir bağlantıya/düğmeye dokunmak veya tıklamak bir seçim. Arama alanına odaklanma bir seçim, yazılan sorgu ayrı belirtiliyor. Yerel hesap listesinden seçim otomasyonun tek `selectOption` adımıdır. İşletim sisteminin listeyi açma ve seçenek seçme dokunuşları ayrı ölçülmedi. Kaydırma seçim sayısına eklenmedi. “y” hedefin kaydırmadan önce, görünümün üst kenarından CSS piksel uzaklığıdır. Sabit alt çubuğun altında kalan satır tam okunmuş sayılmadı.


## Beş işin ölçümü

Her satır bağımsız olarak Bugün’den başlar. Aynı seçim sayısının iki cihazda farklı okuma yüküne yol açtığı yerler ayrıca belirtilmiştir.

| İş ve izlenen yol | 390 px telefon · ölçülen | 1440 px masaüstü · ölçülen | Önerilen hedef |
|---|---|---|---|
| **Bugün ne harcayabilirim?** Bugün → ana gösterge. İlk cevap, “Ay sonuna kalan 17.100,00 ₺” altındaki “Günlük pay 3.420,00 ₺ · 26 Eki 2026”. | **0 dokunuş**, kaydırma yok. Kart y=104. | **0 tıklama**, kaydırma yok. Kart y=136. | **0**. Mevcut “Günlük” tercihi tutarı büyütebiliyor. Yeni kart eklemek gerekmiyor. |
| **Sıradaki ödemeyi kaydet.** Bugün → Yaklaşan hareketler → Örnek aidat → Örnek hesap → Kontrol et → Ödemeyi kaydet. İlk cevap, satırdaki **28 Eki · 100,00 ₺**. “Öde” satırın içindedir. | **3 dokunuş + 1 hesap seçimi**. Aidat y=740–804. Alt gezinme satırın bir kısmını kapatıyor. | **3 tıklama + 1 hesap seçimi**. Aidat y=601–667, tamamı ilk ekranda. | **4 seçim**. Telefonda satırın tamamının ilk ekranda okunması. |
| **Bu ay markete ne harcadım?** Bugün → Raporlar ve geçmiş → Aylık harcamalar ve faturalar → Kategori dağılımı. İlk cevap **Market 1.250,00 ₺**. Kategoriyi genişletmek gerekmiyor. | **2 dokunuş**. İlk bağlantı y=1.572. Aylık sayfa açılınca Market y=930. İki sayfada da kaydırma gerekiyor. | **2 tıklama**. İlk bağlantı y=643. Market y=905, 900 px pencerenin hemen altında. | Mevcut bağlantıyı doğru başlığa yönlendirince **2**. Bağlantı gruptan çıkarılırsa **1**. Ay ve kategori aynı görünümde. |
| **Kartımın ekstre borcu ve son ödeme günü?** İlk ortak cevap Bugün → Yaklaşan hareketler’de **Örnek kart ekstre borcu · 30 Eki · 2.500,00 ₺**. Kartı adına göre bulma yolunu ayrıca denedik: Hesaplarım → Örnek kartı genişlet → Planım → ilgili vade satırını oku. | Bugün’den **0 dokunuş**. Satırı okumak için kaydırmak gerekti (y=803). Hesaplarım yolunda **3 dokunuş**. İkinci seçimde tutar, üçüncüde tarih ve tutar birlikte. | Bugün’den **0**, satır y=664 ve ilk ekranda. Hesaplarım yolunda **3 tıklama**. | Bugün **0**, Hesaplarım üzerinden **2**. Kart Bugün’deki ilk üç kayıttan çıkınca da çalışmalı. |
| **Geçmiş bir işlemin ayrıntısı.** Bugün → Hareketler → arama alanı → “servis” yaz → Eylül servis bedeli satırını aç. Sonuç satırında **Çıkış −275,00 ₺**, açılan ayrıntıda **İşlem · 12 Eyl 2026**. | **3 dokunuş + 1 metin girişi**. Arama y=222, sonuç y=424. Filtreleri açmak veya kaydırmak gerekmedi. | **3 tıklama + 1 metin girişi**. Arama y=256, sonuç y=458. | **3 + yazma**. Bugün’deki son dört kayıttan biriyse doğrudan satır bağlantısı zaten var. |

**Ödeme gerçekten sonuçlandı mı?** İki genişlikte de onayda ödeme günü 26 Ekim, vade ise 28 Ekim’di. “Örnek hesap”, 100,00 ₺ ve tahmini yeni bakiye 19.900,00 ₺ birlikte görüldü. Her oturumda “Ödemeyi kaydet”ten sonra tam bir kez 100 ₺ için `pay_payment` isteği çıktı, çekmece kapandı ve “Ödeme kaydedildi.” ile “Hareketleri gör” göründü. Bu, arayüzün sentetik kayıt sonucudur.

## Aynı tutarı hangi kararda kullanıyorum?

| Görünen bilgi | Dönem ve kapsam | Kullanıcının kararı |
|---|---|---|
| Bugünkü nakit / Toplam nakit | Banka hesapları ve nakit varlıkların mevcut toplamı. Kredi limiti ve yatırımlar bu rakama girmez. | Bugün hesaptan ne ödeyebilirim? |
| Ay sonuna kalan / Ay sonu açığı | Bugünkü nakde ayın henüz alınmamış, harcanabilir geliri eklenir. Kalan yükümlülükler, tampon ve ayrılmış para düşülür. Planım’daki “Kalan ödemeler” bu hesabın bir bileşenidir. | Ayı hangi marjla kapatıyorum? |
| Günlük harcama payı | Pozitif ay sonu payının kalan günlere bölünmüş hali. Açık veya eksik kart takvimi varsa olumlu bir günlük tutar gösterilmemeli. | Bugünkü isteğe bağlı alışverişimi ne kadarla sınırlayayım? |
| Kart borcu / Ekstre borcu / Asgari | Kart borcu kartın güncel toplamını, ekstre borcu kesilmiş dönemin kalanını, asgari ise o ekstre için gereken en düşük ödemeyi anlatır. Arşiv yoksa asgari tahmin olarak etiketlenir. | Borç yüküm ne? Son ödeme gününde neyi kapatabilirim? En az ne ödemeliyim? |
| Market harcaması / Fatura planı | Market, seçili takvim ayında kesinleşmiş hesap ve kart harcamalarının kategorisidir. Açık provizyonlar, ekstre ödemeleri ve gelecek taksitler bu toplama eklenmez. Fatura paneli cari ayın plan ve ödeme durumunu gösterir. | Ne kadar harcadım? Hangi yükümlülük hâlâ açık? |

Hesap kurallarının kaynakları [ay sonu payı](../src/utils/safeToSpend.ts), [günlük pay](../src/pages/DashboardPage.tsx), [ekstre ve asgari](../src/services/financePaymentActions.ts) ve [takvim ayı kapsamı](../src/components/dashboard/MonthlySpendingPanel.tsx).


## Birlikte seçilecek değişiklikler

Aşağıdaki “sonra” görünümleri metin taslağıdır. Ekran görüntüleri ve “bugün” sütunu çalışan uygulamaya aittir. Hedefler henüz ölçülmedi.

### 1. Bugün’de vade uyarısından doğrudan ödeme satırına ulaşmak

| Bugünkü görünüm | Önerilen görünüm | Kazanım ve hedef | Taşınan bilgi ve korunacak durum |
|---|---|---|---|
| Telefonda önce **Bugünün odağı → 1 vade 3 gün içinde → Vadeleri gör**, sonra **Yaklaşan hareketler → Örnek aidat → 28 Eki 2026 · Öde**. İlk kart hangi ödemenin yaklaştığını söylemiyor. | Olağan durumda yaklaşan ilk ödemeyi göstergenin ve kısayolların hemen altında göster. “Örnek aidat · 28 Eki · 100,00 ₺ · Öde”. Üç günlük uyarının kapsadığı tüm ödemeler bu listede görünüyorsa genel uyarıyı burada bir kez ifade et. | Ödemeyi tamamlama için ölçülen **4 seçim → hedef 4**. Kazanım, isim, vade ve tutarın 390 px telefonda ilk görünümde alt çubuğun üstünde birlikte okunması. | Tüm vadeler Planım’daki 30 günlük takvimde, tüm kontroller Bildirimler’de kalır. İlk üç satır dışındaki yakın vadeler için sayı ve takvim bağlantısı gerekir. Açık, gecikme, tutarı beklenen ödeme ve başarısız veri okuması önceliğini korur. |

![Bugün’de genel vade uyarısının ardından alt gezinmeye denk gelen aidat satırı](audit-evidence/simplification/today-390.jpg)

**Önce**　1 vade 3 gün içinde → Vadeleri gör → aşağıda Örnek aidat  
**Sonra**　Örnek aidat · 2 gün sonra, 28 Eki · 100,00 ₺ → Öde  
Masaüstünde iki sütunda hem uyarı hem ödeme okunabiliyor. Sütunları yeniden düzenlemek gerekmiyor. [1440 px görünümü](audit-evidence/simplification/today-1440.jpg)

### 2. Aylık harcamayı doğrudan kategori listesine bağlamak

| Bugünkü görünüm | Önerilen görünüm | Kazanım ve hedef | Taşınan bilgi ve korunacak durum |
|---|---|---|---|
| Varsayılan iki favori **Aktar** ve **Öde**. Bugün → Raporlar ve geçmiş → Aylık harcamalar ve faturalar, özetin en üstünü açıyor. Market tutarını okumak için iki ayrı sayfada aşağı iniliyor (390 px). | Bugün’de raporlar grubunun dışına **Aylık harcamalar** bağlantısı çıkar. Mevcut favorinin kullandığı harcama bölümünü açıp başlığa odakla. İlk aşamada mevcut bağlantıyı aynı hedefe çevirmek tek başına uygulanabilir. | Ölçülen **2 seçim**. Yalnız hedefi düzeltince **2**, bağlantı grubun dışında olunca **1**. Hedef, aylık ekranda ikinci kez kaydırmadan “Market” ve dönemini görmek. İlk beş dışındaki kategoriler için “Diğer kategorileri göster” gerekli kalabilir. | Tarih seçici, kapsam açıklaması ve işlem dökümü Aylık özet’te kalır. Faturalar kendi başlığı ve cari ayıyla erişilir. Aktar/Öde favorileri korunur. Aylık özetin girişindeki açıklamalara ihtiyaç duyan kullanıcı özet sayfasında yukarı çıkabilir. |

![Aylık ekranda kaydırdıktan sonra görülen Market satırı ve dönemi](audit-evidence/simplification/market-390.jpg)

**Önce**　Raporlar ve geçmiş → Aylık harcamalar ve faturalar → kaydır → Market  
**Sonra**　Aylık harcamalar → Ekim 2026 · Market 1.250,00 ₺  
Kullanıcı “Aylık özet”i önceden favoriye aldıysa doğrudan erişim zaten var. Önerinin adım kazancı varsayılan düzen içindir. [1440 px görünümü](audit-evidence/simplification/market-1440.jpg)

### 3. Kartta ekstre tutarıyla vadeyi aynı satırda göstermek

| Bugünkü görünüm | Önerilen görünüm | Kazanım ve hedef | Taşınan bilgi ve korunacak durum |
|---|---|---|---|
| Hesaplarım → Örnek kart. Ön yüzde “Borç 3.750,00 ₺”, açık görünümde “Ekstre borcu 2.500,00 ₺”, “Dönem içi 1.250,00 ₺”. Ekstre satırında son ödeme günü yok. | Mevcut ekstre bağlantısında **Ekstre borcu 2.500,00 ₺ · Son ödeme 30 Eki** göster. Tarihi aynı açık ekstre yükümlülüğünden al. Kartın toplam borcu ön yüzde kendi adıyla kalsın. | Hesaplarım üzerinden ölçülen **3 seçim → hedef 2**. Kullanıcı hangi tarihin aynı tutara ait olduğunu ikinci ekranda eşleştirmekten kurtulur. Bugün’de ekstre ilk üç hareket arasındaysa zaten **0 seçim**. | Ekstre dökümü aynı satırdan açılır. Planım tüm kartları tarih sırasıyla gösterir. Birden çok açık ekstre varsa toplam borca tek bir tarih yakıştırma. En yakın vadenin kendi tutarını belirt. Vade doğrulanamadıysa “Vade doğrulanamadı” göster. |

![Hesaplarım’da açılan kartta toplam borç ve ekstre borcu ayrı, ekstre satırında tarih yok](audit-evidence/simplification/account-390.jpg)

**Önce**　Ekstre borcu 2.500,00 ₺ → Planım → 30 Eki  
**Sonra**　Ekstre borcu 2.500,00 ₺ · Son ödeme 30 Eki → Ekstre ayrıntısı  
Asgari ve varsa tahmini niteliği, ödeme tutarının seçildiği yerde ve ekstre ayrıntısında kalır. [1440 px görünümü](audit-evidence/simplification/account-1440.jpg)


## Tekrarların ekran ve metin karşılığı

| Ekran ve kart | Görünen metin | İkinci karşılaşma | Kullanım farkı ve karar |
|---|---|---|---|
| Bugün · Yaklaşan hareketler | “Örnek aidat”, “28 Eki 2026 · Öde”, “Çıkış −100,00 ₺” | Planım · Önümüzdeki 30 gün, aynı üç metin | İlk üç hareketten hemen ödeme ile 30 günlük sıralama farklı işler. İki satırı koru. Önceki genel uyarıyı öneri 1’de ele al. |
| Bugün · Bugünün odağı | “1 vade 3 gün içinde”, “Vadeleri gör” | Bildirimler · Kontrol listesi, “1 vade 3 gün içinde”, “Yakın vadeleri kaçırmamak için takvimdeki ilk kalemlerden başlamak en güvenlisi.” | Aynı hatırlatma. Bildirimler tam listeyi taşır. Bugün’de satır görünür olduğunda kullanıcıyı yeniden listeye yönlendirmek bir dolambaç yaratır. |
| Bugün · Bugünün odağı | “1 kartta ekstre kesilebilir”, “Ekstreleri kontrol et” | Bildirimler · Kontrol listesi, “1 kartta ekstre kesilebilir”, “Dönem içi kesinleşen harcamalar ekstre borcuna aktarılmaya hazır görünüyor.” | Ekstre oluşturma/inceleme ile mevcut ekstrenin ödemesi ayrı işler. Aidat uyarısı sadeleşirken bu uyarı kaybolmamalı. |
| Bugün · Genel durum | “Nakit 25.000,00 ₺”, “Kart borcu 3.750,00 ₺” | Hesaplarım · “Toplam nakit 25.000,00 ₺”. Kredi kartları · Örnek kart, “Borç 3.750,00 ₺” | Nakit aynı toplam. Kart borçlarının toplamı ile tek kartın borcu sadece örnekte tek kart olduğu için eşit. Genel durum cihaz tercihinden gizlenebilir. Hesap listesindeki bakiyeler ilgili hesabı seçmeye yarar. |
| Bugün · Son işlemler | “Ekim işlem 4”, “24 Eki 2026”, “Çıkış −49,00 ₺” | Hareketler · Son hareketler, gün başlığı ve işlem satırı (aynı kayda bağlantı kaynakta doğrulandı. Bu koşuda ayrı aranan kayıt Eylül servis bedeliydi) | Son dört kayıttan doğrudan açılan ayrıntı aramayı atlar. Daha eski örnek için arama gerekir. Her iki erişimi koru. |
| Aylık özet · Aylık harcamalarım | “Aylık harcamalarım”, ay seçimi, “Bu ayki kayıtlı harcamam”, “2 kesinleşmiş işlem · Banka hesapları ve kredi kartları” | Hemen altında Kategori dağılımı, “Market 1.250,00 ₺”. Üst toplam da 1.250,00 ₺. | Zamanı üç kez anlatan başlıklar kısalabilir. Toplam ve kategori farklı kapsamlardır. tek kategorili örnekte eşitler. “Kesinleşmiş” ve kapsam açıklaması korunur. |
| Bildirimler · Finansal kontrol merkezi | Seçili sekme “Finansal kontrol”, hemen altında “Finansal kontrol merkezi”, sonra “3 açık inceleme · 0 öncelikli” | Üç “Hesaplar” satırının her birinde “Hesap bakiyesini veya kart borcunu bankayla karşılaştır.” Alt Kontrol listesi’nde “3 hesap bankayla karşılaştırılmadı” | Sekme ve başlık aynı yeri açıklıyor. Üç hesabın eylemi ve işaretlenme durumu ise bağımsız. Üç kaydı bir incelemeye indirmek yanlış olur. |
| Ödeme kaydı · Örnek aidat | “Planlanan tutar: 100,00 ₺”, “Güncel işlem tutarı: 100,00 ₺”, “Ödenen gerçek tutar” alanı | İşlemi kontrol et · “Ödenen gerçek tutar 100,00 ₺”, “Tahmini yeni bakiye 19.900,00 ₺”. ardından “Ödeme kaydedildi.” | Form içinde değişmeyen seçili tutar iki yerde okunuyor. Planlanan bedel ile fiilî bedel ayrışabilir. Son onayda tutarı, hesabı, günü ve bakiye etkisini tekrar görmek hata önler. |

**Aylık özetin girişinde bir tekrar daha var.** Bugün’ün ana göstergesindeki “Günlük pay” ile Aylık özet’teki “Günlük harcama payı” aynı değeri kullanıyor. Aylık özet, Aylık harcamalarım’dan önce odak panelini de yerleştiriyor. Bu sıra kaynakta doğrulandı. Harcama niyetiyle gelene ilgili başlığa bağlantı vermek, açığın ve aylık nakit hesabının genel özetten kaldırılmasını gerektirmiyor. [Özetin ekran düzeni](../src/pages/DashboardPage.tsx)

### Daha küçük metin düzeltmeleri

| Bugün | Önerilen görünüm | Kazanım | Kaybolabilecek bilgi ve yeni yeri |
|---|---|---|---|
| Ödeme formunda seçili tutar hem üst bilgide hem düzenlenebilir alanda | Sabit tutarlı aidatta planlanan tutar ile “Ödenen gerçek tutar” alanını yan yana tut. Üstteki üçüncü tutarı kaldır. | Aynı sayıyı formda bir kez daha okumak gerekmez. Onay sayısı aynı. | Farklı ödeme, tahmini tutar, önceki kayıt ve sonucundan emin olunamayan gönderim uyarıları formda kalır. Nihai tutar, tarih ve hesap etkisi onayda yinelenir. [Ödeme formu](audit-evidence/simplification/payment-390.jpg) |
| Bildirimler’de “Finansal kontrol” sekmesinin altında “Finansal kontrol merkezi” | Bölüm başlığını “Açık incelemeler” yapıp mevcut sayıyı aynı satırda ver. Üç hesabın genel yönergesini grup başında bir kez göster. | Başlığı ve üç aynı açıklamayı geçmeden hesaplar okunur. | Her hesap adı, özgül gerekçe, “İnceledim” ve “1 gün ertele” kendi satırında kalır. Eksik kaynak uyarısı grubun üstünde kalır. |
| Aylık harcamalarda başlık, ay seçici ve “Bu ayki kayıtlı harcamam” | Başlık ve ay seçicinin altında “Kesinleşmiş harcama” ile tutar. | Dönemi yeniden okumadan tutarın niteliği anlaşılır. | İşlem sayısı, hesap/kart kapsamı, “Bu toplama neler dahil?” ve “Ayrıntılı analiz” aynı panelde kalır. |

## İlk uygulanacak küçük grup

Önce Bugün’deki mevcut “Aylık harcamalar ve faturalar” bağlantısını, aylık favorinin kullandığı harcama başlığına yönlendirelim. Aynı küçük grupta tek ve doğrulanmış açık ekstresi olan kartın mevcut “Ekstre borcu” satırına son ödeme tarihini ekleyelim. İlki var olan bölüm bağlantısını, ikincisi var olan ödeme takvimini kullanır. İki değişikliğin de sonucu aynı veriyle doğrudan sınanabilir.

Kabul için rapor bağlantısından aylık harcamaya gelişte seçili ay ve ilk kategori görünür olmalı. Hesaplarım’dan kart açıldığında doğrulanmış ekstre tutarı ile kendi vadesi iki seçimde birlikte okunmalı. Sonraki seçim, telefonda olağan vade satırını öne almak olabilir. Bunu denerken nakit açığı, belirsiz tutar ve eksik veri senaryolarında uyarının ilk görünümde kaldığı ayrıca kontrol edilmeli.
