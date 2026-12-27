# Denge V2 ürün kalite denetimi

**Faz 1 ve 2 · 25–26 Aralık 2026 · İncelenen sürüm `main` / `a9db834cdb5b8def5773a8af9a271cf07ebc9786` (#346)**

**Güncel durum** — 28 bulgunun yerel düzeltmeleri, testleri ve yayın öncesi kalan kontroller [uygulama ve doğrulama bölümünde](#uygulama-ve-doğrulama).

## Yönetici özeti

**İlk öncelik TL girişini ve ödeme kararlarını güvenilir kılmak.** 28 bulgunun 6'sı P0, 8'i P1, 12'si P2 ve 2'si P3. P0'ların ikisinde yanlış tutar tarayıcıdan çıkan sentetik yazma isteğine kadar ulaştı. Dördünde kayıtlı verinin hesaplanışı veya ödeme önerisi hatalıydı. Üretimde yanlış kayıt, para transferi veya defter bozulması tespit edildiği sonucuna varılamaz.

- 50.000,00 TL maaş girdisi bazı tarayıcılarda **50 TL** oluyor. Rezerv girişindeki bir ayraç biçimi mevcut payı sıfırlayabiliyor.
- Aynı kartın tahmini asgarisi giriş yoluna göre **2.000 veya 4.000 TL**. Maaş gününde bir sonraki günün **4.000 TL açığı 46.000 TL artı** görünebiliyor.
- Bir harcamanın iki kanıtı bütçede çift sayılıyor. Karttan ödenen planlı gider ve ekstre ödemesi acil fon hedefini ikiye katlayabiliyor.
- Beşli V2 gezinme, tema geçişi ve dar ekran yerleşimi genel olarak güçlü. Sorunlar daha çok eski ve yeni sayfaların aynı değeri farklı üretmesinde, kısayol geçişlerinde ve yardımcı metinlerde yoğunlaşıyor. V2 görsel kimliğini koruyarak hedefli düzeltmeler yeterli.
- [2.652 görünüm ölçümü](audit-evidence/quality/matrix.csv) · [Açık tema](audit-evidence/quality/light.jpg) · [Koyu tema](audit-evidence/quality/dark.jpg) · [Menü ve keşif geçişleri](audit-evidence/quality/navigation.txt) · [Doğrulama günlüğü](audit-evidence/quality/checks.txt)

**Karar sınırı** — Bu belge düzeltme ve kabul planıdır. Uygulama, hesap kuralları, test kaynakları, şema ve canlı veriler değiştirilmedi. Sonraki fazlar ve üretim yayını ayrı onay bekliyor.

## Önceliklendirilmiş bulgular

P0 yanlış finansal sonuç veya yazma, P1 ciddi akış ya da güvenilirlik sorunu, P2 kullanım ve verimlilik, P3 teknik veya görsel bakım. Süreler tek geliştiricinin regresyon testiyle birlikte tahmini iş günüdür. Her satırdaki numara ayrıntı bölümünde aynen aranabilir.

| Kimlik | Öncelik | Karar veya sorun | Kanıt türü | Gün |
|---|---|---|---|---:|
| R01 | P0 | Maaş girdisinin değeri değişiyor | Üç motor, POST | 1–2 |
| R02 | P0 | Kasa payı geçerli görünen girdide sıfırlanıyor | Alan ve PATCH | 0,5–1 |
| F02 | P0 | Arşivsiz ekstrede iki asgari ödeme | İki çekmece | 0,5–1 |
| F01 | P0 | Maaş gününde nakit iki defa artıyor | Üç ekran ve kural | 1–2 |
| F03 | P0 | Acil fon kartla ödenen faturayı çift sayıyor | Saf hesap ve ekran | 1–2 |
| F04 | P0 | SMS ve PDF çifti bütçe aşımı üretiyor | Saf hesap ve iki ekran | 2–3 |
| F05 | P1 | Planlı taksidin nakit vadesi takvimde eksik | Kapsam farkı | 2–3 |
| R03 | P1 | Menüde Enter taslağı kaybettiriyor | Klavye ve geri dönüş | 0,5 |
| R04 | P1 | Yenile düğmesi işlem geçmişini yenilemiyor | İstek kaydı | 1 |
| R05 | P1 | Gece işlemi önceki ayda listeleniyor | Zaman sınırı | 1–2 |
| G01 | P1 | Gizli modda açıklamalar tutarı ele veriyor | Görünür metin | 0,5–1 |
| G02 | P1 | Bildirim içeriğinde tutar ve ad var | Yerel bildirim çıktısı, koşullu risk | 1–2 |
| G03 | P1 | Bilinmeyen fatura tutarı sıfır görünüyor | Dört ekran ve bildirim | 1–2 |
| G04 | P1 | İlk çevrimdışı yenilemede boş sayfa | Gerçek service worker | 1 |
| F06 | P2 | Ödeme üst bilgisi seçili tutarı izlemiyor | İki çekmece | 0,5 |
| R06 | P2 | Nakit giriş filtresinde borç azalışı da var | Filtre anlamı | 0,5–1 |
| R07 | P2 | Kart döngüsü arama hedefi kapalı kalıyor | Geçiş ve yenileme | 0,5 |
| R08 | P2 | Tutarı boş yeni pay kaydedilemiyor | Form ve kod sözleşmesi | 0,25 |
| U01 | P2 | Aylık harcama ve faturalar geç erişiliyor | Uzaklık ve adım | 0,5–1 |
| U02 | P2 | Alınanlar'da tarih kesiliyor | Üç motor | 0,25–0,5 |
| U03 | P2 | Küçük metinlerde ve rozetlerde kontrast | Beş görünüm | 0,5–1 |
| U05 | P2 | İşlem ve menü araması farklı eşleşiyor | Arama deneyleri | 0,5 |
| T01 | P2 | Altın'da dört değerleme okuması tekrarlı | URL dizisi | 1–2 |
| T02 | P2 | V2 bölümleri istatistikte birleşiyor | Olay dizisi | 1–2 |
| T03 | P2 | Büyük geçmişte arama gecikmesi | 100 ve 10.000 satır | 1–2 |
| G06 | P2 | İlk sekmede sonraki sürüm bildirilmiyor | Denetleyici değişimi | 0,5–1 |
| U04 | P3 | Bildirim kapsayıcısında geçersiz erişilebilir ad | 22 axe taraması | 0,25 |
| G05 | P3 | Geri yükleme belgesi eski akışı anlatıyor | Test ve kaynak | 0,125 |

## En yüksek faydayı sağlayacak 10 iyileştirme

Sıra, yanlış para tutarı veya karar olasılığını, etkilenen akış sayısını ve değişikliğin maliyetini birlikte gözetiyor. Aynı değişiklikle çözülebilecek maddeler birleştirildi.

1. **R01, R02, R08** — TL metnini kayıpsız al. Boş, sıfır ve geçersiz girdiyi ayır. İlk düzeltme maaş ve rezervle sınırlı kalsın.
2. **F02, F06** — Tek asgari hesap kullan. Ödeme öncesi borç ve kullanıcının seçtiği ödeme ayrı görünsün.
3. **F01** — Maaş günü çift geliri kaldır. Bugün ve Planım aynı risk kararını versin.
4. **F03** — Acil fonun hesabında kart ödemesini yalnız nakit çıktığında say.
5. **F04** — Kanıtlanmış SMS/PDF çiftini bütçede tekilleştir. Gerçek iki alışverişi eleme.
6. **F05, G03** — Takvimde eksik vade ve belirsiz tutarın etkisini göster. Kullanıcı eksik bilgiyle ödeme kararı vermesin.
7. **G01, G02** — Görünür metinleri maskele. Bildirim ayrıntılarını kullanıcının cihaz tercihine bağla.
8. **R03, G04, G06** — Taslağı ve çevrimdışı dönüşü koru. Güncelleme geldiğinde anlaşılır bir devam yolu ver.
9. **R04, R05, R06, U05** — Hareketler'i yenilediğinde doğru gün, hesap ve yönde en son işlemi bulabil.
10. **U01, R07** — Aylık harcamayı favoriye alabilmeyi ve aranan bölümün doğrudan açılmasını sağla.

## Kapsam ve kanıt standardı

Uzak dal başlangıçta ve devam oturumunda `git ls-remote origin refs/heads/main` ile doğrulandı. Açık çalışma dalı `d3d28c0` (#313) olduğundan 28 commit ilerideki sürüm ayrı bir Git çalışma ağacında incelendi. Tüm kaynak yolları ve satırlar #346'ya aittir. #328–329 V2 geçişi, #331 kart hizası, #333–335 ekstre, otomasyon ve çevrimdışı sıra, #336–342 bildirim merkezleri, güvenli alan, para yönü ve üretimde kalıcı V2, #343–346 menü, yönlendirme ve kaydırma değişiklikleri karşılaştırıldı.

Kanonik kurallar, hızlı görev rotası, `DENGE_V2.md`, finans, kart, özet, kullanım, performans, risk ve kurtarma belgeleri incelendi. 8 Kasım mantık, görsel ve form raporları 9 Kasım kapanışıyla birlikte okundu. Kapanan maddeler otomatik olarak yeniden açılmadı. Önceki M13 yerel sayıyı uygulama içinde yorumlama sorunuydu. R01'de değer tarayıcı alanına girerken değişiyor. Aralık kullanım değerlendirmesi ve 4 Aralık tasarım kaydı günlük hedeflerin tarihsel dayanağıdır.

Finans, gezinme/form ve gizlilik incelemeleri bağımsız yürütüldü. Merkezi incelemede aynı nedenler birleştirildi, P0 örnekleri yeniden çalıştırıldı. Finans kolunda kalan ham deneyler ayrı ayrı kaynak ve ekranla karşılaştırıldı. Görülen UI, hesap, sahte taşıma isteği ve iş kuralı kanıtları ayrıldı. Örneğin yanlış POST, veritabanının gerçekten yanlış satır sakladığını göstermez.

### Tarayıcı matrisi

- Linux, Playwright, Chromium 156, Firefox 153, WebKit 26.5. WebKit başsız WPE ile kullanıcı dizinindeki kitaplıkları kullandı. 26 görünüm × 17 genişlik × 2 tema × 3 motor. Her motorda 884 benzersiz örnek. Kök genişliğinde 1 pikselden büyük taşma, yanlış tema, yakalanmamış sayfa hatası veya genel çökme ekranı gözlenmedi. Bu kontroller kart içi kesilmeyi dışlamıyor.
- 320, 360, 375, 390, 414, 430, 768, 930, 931, 1024, 1140, 1141, 1280, 1366, 1440, 1536, 1920 CSS pikseli. Yükseklikler 568, 640, 768, 844 ve 1100 arasında genişliğe göre seçildi. Tüm genişlik-yükseklik çiftleri denenmedi. Her tema ve adres yeni sayfada açıldı. İçerik işareti ve yazı tiplerinden sonra pencere boyutu sırayla değiştirildi. [Ham matris](audit-evidence/quality/matrix.csv) her ölçümü içerir.
- Kapsam, `tests/e2e/v2-routes.spec.ts` içindeki 20 korumalı rota ile Hesaplarım, Planım, Portföyüm, Bildirimler, Aylık özet ve giriş. Alt ekranlar banka/kart, varlık, maaş, altın, hisse, araç, kredi, kişi, ödeme, hedef, satın alma kararı, liste, gider grubu, analiz, hareket, asistan, veri kontrolü, bakım ve kullanım istatistiğini içeriyor.
- Chromium'da 930'da alt çubuk 67 piksel, 931'de sol menü 238 piksel. 1140'ta tek, 1141'de çift sütun. [Masaüstü](audit-evidence/quality/0-light-1366.png), [mobil menü](audit-evidence/quality/menu.png), [uzun kişi/kurum adı ve büyük tutar](audit-evidence/quality/stress1.png), [boş hesap](audit-evidence/quality/empty0.png), [koyu Veri kontrolü](audit-evidence/quality/17-dark-390.png). Tam sayfa görüntüsünde sabit alt menü çekim anındaki konumunda kalır. Bu tek başına örtüşme kanıtı sayılmadı.
- 11 görünümde boş ve uzun metinli 9.876.543.210,87 TL stres verisi, aynı 11 görünümde iki tema ile erişilebilirlik taraması. [Yakınlaştırma](audit-evidence/quality/zoom.txt) Chromium'da beş rotada 2× görsel ölçek ve ayrıca 640×450 yeniden yerleşimle ölçüldü. Gerçek masaüstü Ctrl+ yakınlaştırması, iPhone çentiği, Safari sanal klavyesi ve VoiceOver fiziksel cihazda doğrulanmadı. Önceki U01 telefon belirtisi açık kalıyor. Bu rapordaki U01 ayrı bir kimlik.
- Tab → İçeriğe geç → Enter ana içeriğe odaklandı. Escape ile menü kapanınca odak açan düğmeye döndü. Dokunmatik ödeme ve arama testlerinde 390×440 ve 390×410'a küçültme kullanıldı. Form, çekmece, onay, seçim ve geri bildirim bu akışlarda görüldü. Tüm ipuçları ve açılır menüler tek tek sınanmadı.

### Gezinme ve günlük iş yükü

| Bugün'den hedef | Gözlenen yol | Seçim sayısı |
|---|---|---:|
| Hareket listesi | Hareketler | 1 |
| Transfer başlangıcı | Varsayılan Aktar favorisi | 1 |
| Ödeme listesi | Varsayılan Öde favorisi | 1 |
| Yaklaşan ödemeyi açma | İlk üç satırda eylemi olan aidat | 1 |
| Harcama formu | İşlem ekle → Harcama ekle | 2 |
| Ekstre dökümü | Hesaplarım → kartı genişlet → Ekstre borcu | 3 |
| Aylık özet | Menü → Aylık özet | 2 |
| Gider kategorisi | Hareketler → Kategori → Takvim ayı seçimi | 3 mantıksal seçim |

Sayım hedefe erişime kadar. Form alanları, kaydırma ve finansal onay dahil değil. Ekrana göre varsayılan seçim ve görünür satır değişir. 390×844 Chromium'da sayfa boyları Bugün 1.405, Planım 1.768, Bildirimler 1.770, Analiz 2.594, Veri kontrolü 2.691 ve Aylık özet 2.962 piksel. Önce riskleri gösteren uzun sayfalarda hedefli bağlantı, tüm panelleri yeniden düzenlemekten daha düşük riskli.

37 menü ve 46 keşif bağlantısında tıklama sonrası URL beklenen href ile eşleşti. Aynı URL'ye giden farklı başlıklar ayrı tıklamadır. [Günlükteki](audit-evidence/quality/navigation.txt) `missing` listesi iki dizinin birebir URL farkıdır. Erişilemez özellik sayısı olarak kullanılmamalı. Örneğin karşılaştırma hash ile ayrı bir görünüm açıyor, aylık takip hedef bölümünün takma adını kullanıyor. URL eşleşmesi panelin açıldığını da kanıtlamıyor, R07 bunun örneği. Eski adreslerde filtre taşıma, favoriyi yeniden açma, Findeks, incelenen kayıtlar ve defterden kaynağa dönme odak testlerinde geçti. Hareket listesi belleği sayfa anahtarına bağlı. Yenilemede temizlenmesi belgelenmiş davranış.

**Kullanım verisinin sınırı** — `docs/UX_USAGE_REVIEW_2026-12-02.md` içindeki tarihsel 30 günde 19 aktif gün, 224 sayfa açılışı ve 9 tamamlanan işlem var. Özet 87 açılış/19 gün, Hesaplar ve kartlar 58/18. O zamanki kullanıcı hedefi aylık harcama, kategori ve fatura takibiydi. Yeni üretim oturumu açılmadı. Bu rakamlar güncel V2 yoğunluğunu kanıtlamaz. T02 giderilmeden sekme kullanımına bakarak özellik kaldırılmamalı.

## Finansal sonuçlar ve ödeme kararları

### F01 · P0 · Maaş gününde takvim geliri iki kere kullanıyor

- **Tekrar ve etki** — Test saatini İstanbul'da 2 Kasım 2026 Pazartesi öğlene sabitle. Tek hesabın bakiyesi 51.000 TL, 1 Ekim'den geçerli net maaş 50.000 TL, 3 Kasım tek seferlik öğrenim ücreti 55.000 TL olsun. Diğer varlık ve rezervleri boşalt. [Hesaplarım](audit-evidence/quality/salary-hesaplar.png) 51.000 TL. Planım'da 3 Kasım'a basınca [tahmin](audit-evidence/quality/salary-plan.png) **+46.000 TL**. Beklenen **−4.000 TL**. Aynı hata yedi günlük risk uyarısını bastırabilir. [Bugün](audit-evidence/quality/salary-bugun.png) 9.000 TL ay sonu açığı gösteriyor. Bu son rakam 5.000 TL tamponu da içerir ve gün sonu nakdiyle birebir karşılaştırılamaz.
- **Kök neden** — `docs/FINANCE_RULES.md` satır 917 ile `src/utils/financeSummary.ts:509–510` ilk iş günü dahil maaşı bakiyede sayıyor. `src/utils/obligations.ts:499–516,559–564` takvim kaydını üretip özetinde alınmış geliri dışlıyor. `src/v2/Insights.tsx:52–54` ve `src/v2/Workspace.tsx:125–128` aynı günün girişini bakiyeye ekliyor.
- **Öneri ve kabul** — Takvim izini koru. Günlük bakiye ve açık aramasında alınmış varsayılan maaşın ilave etkisini sıfırla. Önceki gün, ilk iş günü, ertesi gün ve iki aya uzanan pencerede her maaş en çok bir kez etkili olsun. Örnekte 3 Kasım açığı görünmeli. Gerçek banka hareketi üretme. **Orta risk, 1–2 gün.**

### F02 · P0 · Arşivsiz ekstrede ödeme yolu asgari tutarı değiştiriyor

- **Tekrar ve etki** — 26 Ekim'de limiti 60.000 TL, borcu tamamen ekstreye ait 10.000 TL, kesimi 20, vadesi 30 olan bir kart oluştur. Açık arşiv satırı olmasın. [Planım → Örnek kart ekstre borcu](audit-evidence/quality/minimum-plan.png) ve [Kartlar → Borç ödemesi kaydet](audit-evidence/quality/minimum-kart.png) yollarında “Tahmini asgari tutar”ı seç. Alan ilkinde 2.000, ikincisinde 4.000 TL. Kullanıcı düşük tahmini esas alabilir. Bu ekran bankaya havale yapmıyor.
- **Kök neden** — `src/utils/obligations.ts:353–372` arşivsiz dalda yalnız tabanı veriyor. Arşivli dal ve `src/pages/CardsPage.tsx:235–236` oranı da veriyor. `src/components/finance/FinancePaymentDrawer.tsx:95–98` oran boşsa `src/utils/financeObligationRules.ts:83–94` içindeki %20 varsayılanına düşüyor.
- **Beklenti, öneri ve kabul** — Projenin limit kademesini her girişte aynı yardımcıyla çöz. Bu örnekte iki yol da 4.000 TL göstermeli. 50.000 TL'de %20, üzerindeki ilk kuruşta %40, yalnız dönem içi borçta asgari ipucu yok. Kısmi ödeme, açık arşiv ve ortak limit testleri eklensin. Bu karşılaştırma proje kuralına dayanıyor, bankanın düzenlediği gerçek asgari tutarı doğrulamıyor. **Düşük risk, 0,5–1 gün.**

### F03 · P0 · Kartla ödenen fatura acil fon hedefini ikiye katlıyor

- **Tekrar ve etki** — 26 Ekim 2026'da son altı tamamlanmış ayın yalnız Eylül'ünde hareket olsun. Manuel bir planın 1.000 TL'lik ödemesi 10 Eylül'de kredi kartına işlensin. Harcama kaynağı `payment_auto`, olay anahtarı `payment:payment-1:20260910130000000000`, geçmiş satırında ayrı eşleşme kimliği yok. Aynı kartın 1.000 TL ekstresi 20 Eylül'de bankadan ödensin. Altı aylık gider hedefi aç. [Acil fon](audit-evidence/quality/acil-fon.png) 12.000 TL. [Gerçekleşen nakit çıkışı](audit-evidence/quality/finance.txt) 1.000 TL, proje aktif ay ortalamasına göre hedef **6.000 TL** olmalı. Gereken birikim şişiyor.
- **Kök neden** — `src/pages/PlanningPage.tsx:95–101` ve `src/utils/goalTargetAnchor.ts:109–122` nakit çıkışına kart harcama kanıtını geçirmiyor. `src/utils/realizedCashFlow.ts:47–77,130–137` bu anahtar olmadan manuel ödemeyi nakit sayıyor. Sonra ekstre ödemesi de toplanıyor.
- **Öneri ve kabul** — Gider ortalamasının tüm tüketicilerine aynı zaman aralığındaki kanıtı taşı. Geçmiş eksikse hedefe güven işareti verme. Örnekte tek nakit çıkışı ve 6.000 TL hedef, aynı ay gerçekten nakitle ödenen ayrı 1.000 TL faturada 12.000 TL hedef beklenir. Farklı ay, iptal, iade ve manuel kart seçimi ayrı test edilmeli. **Orta risk, 1–2 gün.**

### F04 · P0 · Tekilleştirilen SMS ve PDF aynı bütçeyi iki kez tüketiyor

- **Tekrar ve etki** — 1 Ekim'de aynı sahip, kart, gün ve “MAVİ MARKET” için iki adet 500 TL kesinleşmiş tek çekim kullan. İlk satır dönem içinde ödenmiş SMS, ikincisi daha sonra içe alınmış ve banka tutarı 500 TL ile uzlaşmış 10 Ekim ekstresine bağlı PDF. Başka aday ve provizyon yok. Market limiti 800 TL. Hareketler → Kategori → Takvim ayı → Tüm kartlar → Ekim → Market. [Aynı ekranda](audit-evidence/quality/kategori-tek.png) harcama 500 TL ve bütçe kullanımı 1.000 TL. [Planım](audit-evidence/quality/butce-cift.png) %125 kullanım ve 200 TL aşım veriyor. Tek alışveriş için kullanım %62,5 ve kalan 300 TL olmalı.
- **Kök neden** — `src/utils/categorySpending.ts:41–42,74–77` yalnız kanıtlı çifti `src/utils/statementExpenseDuplicates.ts` ile ayırıyor. `src/utils/budgetAlerts.ts:46–66` iptal olmayan iki satırı da alıyor. `src/pages/AnalysisPage.categories.tsx:63,94` ve `src/pages/PlanningPage.tsx:262,383` aynı bütçe hesabını kullanıyor. Bütçenin provizyonu kapsaması bilinçli bir kural. Bu örnekte iki satır da kesinleşmiş.
- **Öneri ve kabul** — Tam eşleşme kanıtı varsa bütçenin okuma tarafında aynı kopyayı bir kez ele. Üçüncü aday, farklı iş yeri, doğrulanmamış ekstre veya eksik veri halinde otomatik eleme yapma. Provizyon kapsamını koru. İki ekranda 500 TL görünsün. Geçmişe yazma ve ledger değişikliği olmamalı. **Orta–yüksek risk, 2–3 gün.**

### F05 · P1 · Karta yansıyan taksidin nakit vadesi günlük tahminde eksik

- **Tekrar ve etki** — 26 Ekim'de 4.000 TL nakit ve 27 Ekim kesimli, 30 Ekim vadeli kart kullan. Borç 5.000 TL, ekstre ve dönem içi kovaları sıfır. 27 Ekim tarihli 5.000 TL planlı son taksit dışında hareket yok. [Planım](audit-evidence/quality/taksit-plan.png) üstte 5.000 TL kalan ödeme gösteriyor. 27'sinde K işareti doğru. 30'una basınca “Kayıtlı hareket yok” ve +4.000 TL tahmin görünüyor. Vade dahil edilse −1.000 TL olur. Günlük tahminin yalnız takvim kayıtlarını kapsadığı belgelenmiş. Bu yüzden kapsam ve risk iletişimi sorunu olarak değerlendirildi.
- **Kök neden** — `src/utils/obligations.ts:401–418` karta yansımaya sıfır nakit atıyor. Aylık özet `src/utils/financeSummary.ts:481,505–506` ile ayrı nakit vadesi ekliyor. `src/v2/Insights.tsx:52–54` ve Bugün risk listesi bu ikinci kaynağı görmüyor.
- **Öneri ve kabul** — `src/utils/cardStatement.ts:88–99` içindeki vade kuralı ve `docs/CARD_DEBT_TRANSITIONS.md` ile aynı kapsamı kullan veya atlanan vadeyi tutarıyla görünür kıl. Karta yansıma gününde nakit değişmesin. Gerçek ekstre oluşunca tahmin kalksın, tek ödeme iki kez düşmesin. Kesim sonrası taksit ve eksik tarih ayrıca sınansın. **Orta–yüksek risk, 2–3 gün.**

### F06 · P2 · Kısmi ödeme seçilince üstteki “Güncel işlem tutarı” değişmiyor

- **Tekrar ve etki** — F02'de Kartlar yolundan 4.000 TL'yi seç. [Üst bilgi](audit-evidence/quality/minimum-kart.png) 10.000 TL, giriş 4.000 TL. Hangi tutarın işleneceği belirsizleşiyor. Yanlış tahsilat kanıtı yok.
- **Kök neden** — `src/components/finance/PaymentContextSummary.tsx:13` başlangıçtaki `intent.amount` değerini yazıyor. `src/components/finance/AccountPaymentModal.tsx:116,261–267` güncel girişe bakıyor.
- **Öneri ve kabul** — Kalan borcu “Ödeme öncesi borç” olarak etiketle, yinelenen bilgiyi kaldır veya güncel işlemi gerçek girişten göster. Elle değişiklikte ve asgari/tam seçiminde önizleme, kaynak hesap etkisi ve onay aynı tutarı taşımalı. **Düşük risk, 0,5 gün.**

## Formlar, işlem geçmişi ve gezinme

### R01 · P0 · Net maaş girişi Türkçe biçimde yüz veya bin kat sapabiliyor

[Maaş alanı](audit-evidence/quality/route-salary.png) · [Önizleme](audit-evidence/quality/route-review.png) · [POST ve PATCH](audit-evidence/quality/form.txt) · [Üç tarayıcı](audit-evidence/quality/probes.txt)

- **Yer ve kök neden** — `src/pages/SalaryPage.tsx:12,76`, `src/components/CrudPage.tsx:762,856–863,1032–1054`, `src/utils/formatCurrency.ts:131–137`. HTML sayı alanı tuşları işlerken virgülü düşürebiliyor. Uygulamaya yalnız tarayıcının dönüştürdüğü sayı ulaşıyor. Ortak formun özel doğrulaması `step` ihlalini de engellemiyor.
- **Tekrar ve etki** — 390×844 Chromium 156, Playwright `locale: tr-TR`, İstanbul. `/varliklar/maas?new=1` adresinde Net maaş alanını temizleyip `pressSequentially('50.000,00')` ile tuşla. Alan `50.00000`, Kontrol et ekranı 50, sentetik POST gövdesi `amount: 50` oldu. `1234,56` yazılınca DOM değeri `123456` oldu. Önizleme yanlış rakamı fark etme fırsatı veriyor. Onaylanırsa geliri ve buna bağlı tahminleri etkiler. WebKit 26.5 de 50.000,00 girişini 50.00000 olarak aldı. Firefox 153 aynı girdiyi geçersiz saydı. 1234,56 Firefox ve WebKit’te 1234.56 oldu. Aynı koşulda Chromium’da Kaydet'e çift tıklamak tek POST üretti. İşletim sistemi ve klavye yereli sonucu etkileyebilir.
- **Beklenen, öneri ve kabul** — Net maaşı ham metin olarak alıp TL için açık ayraç kurallarıyla doğrula. Sırasıyla 50.000,00 ve 1.234,56 TL gösterilip aynı değerler yazılmalı. Geçersiz girişte istek çıkmamalı. Tuşlama ve yapıştırmayı ayrı dene. Gram, adet, oran ve gün alanlarını topluca değiştirme. **Risk orta, 1–2 iş günü.**

### R02 · P0 · Birden fazla virgüllü tutar ayrılan payı sıfırlayabiliyor

[Yapıştırma](audit-evidence/quality/route-reserve-before.png) · [Alanı terk etme](audit-evidence/quality/route-reserve-after.png) · [İstek](audit-evidence/quality/form.txt)

- **Yer ve kök neden** — `src/utils/formatCurrency.ts:117–128,140–146`, `src/components/finance/MoneyInput.tsx:25–36`, `src/components/finance/KasaModuPanel.tsx:100–115`. Katı doğrulama gruplu sayıyı kabul ediyor. Alttaki ayrıştırıcı yalnız ilk virgülü değiştirip geçersiz sayıya sıfır döndürüyor. Alan odağı kaybedince bu sıfırı gerçek girdi gibi gösteriyor.
- **Tekrar ve etki** — `/odemeler/hedefler#kasa` → Bağımsız payı düzenle → Ayrılan tutar alanına `1,234,567` yapıştır → Tab → Kaydet. Değer 0 oldu, sentetik PATCH isteğinde `reserved_amount: 0` görüldü. Aynı alanda `1.234,56` ve `1,234.56` doğru çözüldü. Hatalı kayıt rezervi kaldırıp harcanabilir tutarı olduğundan yüksek gösterebilir. Banka bakiyesi değişmez.
- **Beklenen, öneri ve kabul** — Katı ayrıştırıcı kabul ettiği gruplama biçimini tam çözmeli veya açıklayıcı hata verip yazmayı durdurmalı. Hatalı metin hiçbir zaman gerçek sıfır sayılmamalı. Elle yazılan 0, iki yerel biçim, birden çok grup ve bozuk gruplama için alanı terk etme ve gönderme testleri ekle. **Risk orta, 0,5–1 iş günü.**

### R03 · P1 · Menüde Enter ile geçiş harcama taslağını uyarısız siliyor

[Taslak](audit-evidence/quality/route-draft.png) · [Menü](audit-evidence/quality/route-menu.png) · [Geçişler](audit-evidence/quality/flow.txt)

- **Yer ve kök neden** — `src/v2/Shell.tsx:120–129` tek sonuçta doğrudan `navigate` çağırıyor. `src/lib/navigationSafety.ts:31–42,50–62` bağlantı tıklamasını, geçmişi ve sayfadan çıkışı koruyor. Bu programlı geçiş o kontrollerden geçmiyor.
- **Tekrar ve etki** — `/kartlar?section=kartlar&panel=manuel` → Örnek kart, 250 TL, Market → Menü ve tercihler → “maas”. Sonuca tıklayıp vazgeçince taslak kalıyor. Aynı arama kutusunda Enter'a basınca ek onay olmadan Maaş açılıyor. Tarayıcı geri komutuyla dönünce açıklama boş, ileri ile yine Maaş açılıyor. Kayıp girilmiş taslakla sınırlı.
- **Beklenen, öneri ve kabul** — Tek sonucun gerçek bağlantısını aynı güvenlik denetimiyle etkinleştir. Fare ve klavyede bir onay olmalı, iptal alan değerlerini ve konumu korumalı, devam bir kez yönlendirmeli. Temiz formda ek onay çıkmamalı. **Risk düşük, 0,5 gün.**

### R04 · P1 · Hareketler yenilemesi İşlemler listesini güncellemiyor

[Düğmeden sonra](audit-evidence/quality/route-refresh.png) · [Tam yenileme](audit-evidence/quality/route-reload.png) · [İstekler](audit-evidence/quality/flow.txt)

- **Yer ve kök neden** — `src/pages/AnalysisPage.activity.tsx:50–67,75–79,96` iki defteri okuyor. `src/pages/AnalysisPage.data.ts:38–54` işlem geçmişini finans özetinden alıyor. `src/v2/Timeline.tsx:94` bu ayrı kaynağı yenilemiyor.
- **Tekrar ve etki** — `mockApp` içinde `transaction_history` dizisine önce Market, `/analiz/detay` → İşlemler açıldıktan sonra Gezi ekle. Listeyi yenile düğmesi yalnız `card_ledger` ve `account_ledger` çağırdı. Market tek başına kaldı. Tam yenileme `fetch_finance_snapshot` çağırdı ve Gezi göründü. Başka cihazda veya otomasyonla eklenen kaydın yapılmadığı sanılabilir.
- **Beklenen, öneri ve kabul** — Seçilen görünümün tüm kaynaklarını birlikte yenile, kısmi hatada son veriyi ve uyarıyı koru. İşlemler ve Tümü görünümünde yeni satır bir kez belirmeli. Arama, ay ve açık satır değişmemeli. **Risk orta, 1 gün.**

### R05 · P1 · Gece yarısından sonraki hareket önceki güne ve aya düşüyor

[Ay filtresi](audit-evidence/quality/route-month.png) · [Nakit karşılaştırması](audit-evidence/quality/finance.txt)

- **Yer ve kök neden** — `src/utils/activityFeed.ts` içindeki `groupByDate`, `src/v2/Timeline.tsx:61,70,150` ve `src/v2/Workspace.tsx:254` doğrudan zaman damgasının başını kullanıyor. Maaş eşleştirmesi ise `supabase/functions/_shared/automationRules.ts:24–26` içinde İstanbul gününe dönüştürüyor.
- **Tekrar ve etki** — İstanbul saat diliminde `2026-09-30T21:30:00+00:00` zaman damgalı Market ödemesini aç. Yerel saat 1 Ekim 00.30. Hareketler → İşlemler satırı 30 Eylül altında. Ay filtresi Eylül'ü kullanıyor. Ayrı saf hesapta aynı zaman damgası ve 111 TL ile gerçekleşen nakit 111 TL’yi Ekim’e ekledi. Bu bir liste ve dönem seçimi sorunu. Defter toplamında bozulma kanıtı yok.
- **Beklenen, öneri ve kabul** — İşlem zaman damgaları için ortak İstanbul gününü kullan. Tarih olarak kaydedilen alanlara saat dönüşümü uygulama. UTC ve +03:00 biçiminde aynı an, Bugün ve Hareketler'de aynı günü ve ayı vermeli. Ay, yıl ve artık gün geçişinin iki yanında doğrula. **Risk orta, 1–2 gün.**

### R06 · P2 · Giriş filtresine kart borcu azalışları da giriyor

[Giriş filtresi](audit-evidence/quality/route-card-inflow.png)

- **Yer ve kök neden** — `src/utils/activityFeed.ts:46–61` negatif kart deltasına `inflow` atıyor. `src/v2/FlowAmount.tsx:7–15` kartın borç yönünü doğru yazıyor. `src/v2/Timeline.tsx:70,109–111` filtre için aynı ayrımı uygulamıyor.
- **Tekrar ve etki** — `card_ledger` içinde tek `credit` olayı, `amount_kurus: -28000`, banka hareketi yok. Hareketler → Tümü → Filtreler → Giriş altında tek sonuç “Borç azaldı −280,00 ₺”. Kullanıcı nakit girişini ararken kart borç değişimi de görüyor. Bu, filtre anlamındaki belirsizlik. Para hesabı ve satır işareti doğru.
- **Beklenen, öneri ve kabul** — `docs/DENGE_V2.md` para yönü kuralını filtre etiketine de taşı. Kart bölümünde borç artışı ve azalışı, Tümü'nde nakit ve borç seçenekleri anlaşılır biçimde ayrılmalı. Nakit girişi seçiminde örnek satır dönmemeli, borç azalışında görünmeli. **Risk düşük, 0,5–1 gün.**

### R07 · P2 · Kart döngüsü aynı ekrandan aranınca kapalı kalıyor

[Kapalı bölüm](audit-evidence/quality/route-cycle.png) · [Konum](audit-evidence/quality/flow.txt)

- **Yer ve kök neden** — `src/utils/featureDiscovery.ts:13`, `src/pages/CardsPage.tsx:397`, `src/components/ui/deferred-details.tsx:12–19`. Döngü yalnız ilk bağlanıştaki `defaultOpen` değerini alıyor. Aynı sayfaya ikinci yönlendirmeyi izlemiyor.
- **Tekrar ve etki** — `/kartlar?section=kartlar&view=summary` → Ara ve keşfet → Kart döngüsü. URL'de `cycle=1`, 390×844 ekranda bölüm üst kenarı 1080 px, kapalı. Yenileyince açılıyor fakat yine ilk görünümün aşağısında kalıyor. Aranan özellik görünürde yok.
- **Beklenen, öneri ve kabul** — İşlem takibindeki `openRequestKey` yaklaşımını ve hedef odaklamayı kullan. Doğrudan giriş, toplu özetten arama ve kapattıktan sonra favoriden açma hedefi görünür yapmalı. Sonraki veri yenilemesi elle kapatılan bölümü açmamalı. **Risk düşük, 0,5 gün.**

### R08 · P2 · Tutarı belirtilmeyen rezerv formu kaydedilemiyor

[Form hatası](audit-evidence/quality/route-reserve-empty.png)

- **Yer ve kök neden** — `src/components/finance/KasaModuPanel.tsx:100–104,236–240` boş tutarı isteğe bağlı tanımlıyor. `src/utils/formatCurrency.ts:140–146` boşu geçersiz sayıyor.
- **Tekrar ve etki** — Planım → Ayrılan para → Pay ekle. Yalnız adı girip Kaydet'e bas. “Geçerli ve negatif olmayan bir tutar gir” hatası çıkıyor. Kullanıcı, tutarı sonradan ayrılacak bir pay için sıfırı elle girmek zorunda.
- **Beklenen, öneri ve kabul** — Yalnız yeni pay oluştururken boş alanı sözleşmedeki gibi 0 kabul edip bunu etikette belirt. Düzenlemede mevcut rezervin yanlışlıkla silinmesini önle. Geçersiz metin ve negatif tutarda yazma engeli sürmeli. **Risk düşük, 0,25 gün.**

## Gizlilik, bağlantı ve kurtarma

### G01 · P1 · Gizli modda açıklamalardaki tutarlar okunuyor

- **Etki ve kanıt** — Tutar sütunu maskelenmişken [Provizyonlar](audit-evidence/quality/G01-provizyon.png) satırında “Market 167,32 TL”, [Vadeler](audit-evidence/quality/G01-vade.png) ve [Kayıtlı planlar](audit-evidence/quality/G01-planlar.png) başlığında “Aidat 7.613,48 TL” okunuyor. Ekran paylaşımında aynı rakam açığa çıkabiliyor. Sorun, tutar içeren serbest metinle sınırlı. [Veri Sağlığı kontrolündeki](audit-evidence/quality/G01-kontrol.png) sentetik tutarsız kayıt başlığında da tekrarlandı.
- **Tekrar** — `tests/e2e/audit-fixtures.ts` içindeki `mockApp` ile ödeme başlığına yukarıdaki metni, provizyondaki kart harcamasına aynı tutarı içeren açıklamayı ver. Bugün'de “Tutarları gizle”ye bas. Ödemeler'in iki sekmesini ve Hesaplarım → Provizyonlar'ı aç. Aynı başlık Bugün satırında maskeleniyor.
- **Kök neden** — `src/v2/Workspace.tsx:51–56` başlıkta `maskText` kullanıyor. `src/pages/CardsPage.statements.tsx:191`, `src/components/finance/ObligationsCalendar.tsx:185`, `src/pages/PaymentsPage.tsx:546,561` ve `src/pages/DataHealthPage.components.tsx:84` doğrudan açıklama veya başlık yazıyor.
- **Beklenti, çözüm ve kabul** — Aynı maske kuralını görünür metin ve erişilebilir adlara uygula. Gizli modda 167,32 TL veya 7.613,48 TL örnekleri metin ve erişilebilir ad taramasında çıkmamalı. Göster modunda özgün değer dönmeli, düzenlenen veya saklanan metin değişmemeli. **Düşük risk, 0,5–1 gün.**

### G02 · P1 · Bildirim içeriğinin gizliliği cihaz tercihinden bağımsız

- **Etki ve kanıt** — [Üretilen bildirimler](audit-evidence/quality/G02-G03-push.txt) ödeme adını ve 7.613,48 ₺ tutarı taşıyor. Web Push önizlemeleri açık bir cihazda bu bilgi kilit ekranına çıkabilir. Doğrulama yerel bildirim oluşturma çağrısına kadar yapıldı. Gerçek cihaza teslim veya kilit ekranı görünürlüğü sınanmadı.
- **Tekrar** — `supabase/functions/push-notify/index.ts` dosyasındaki `loadCandidates` işlevini yerelde, tek sentetik abone ve 27 Ekim 2026 vadeli Elektrik ödemesiyle çalıştır. Gün 26 Ekim 2026, haftanın günü `Mon`, diğer sorgular boş. Çıktıdaki `payload` nesnesini `public/sw.js` push dinleyicisine ilet, sahte `showNotification` bağımsız değişkenlerini kaydet. Ağ gönderimi gerekmez.
- **Kök neden** — `src/hooks/useBalancePrivacy.tsx` tercihi tarayıcı yerel deposunda. `src/components/finance/NotificationSettings.tsx:32–55` tür ve saat seçtiriyor. Edge başlık ve gövdeyi önceden ad ve tutarla dolduruyor (`index.ts:989,1005,1129,1177,1196,1286,1376`), `public/sw.js:9–24` doğrudan gösteriyor. İzleme bildirimlerinde ise genel metin zaten var.
- **Beklenti, çözüm ve kabul** — Varsayılan bildirimi genel tut. Ayrıntı isteniyorsa cihaz bazlı açık tercih ve gizleme önceliği belirle. Tercih bilinmiyorsa, gizliyse veya oturum kapalıysa tutar, kişi ve kurum adı görünmemeli. Vade, ekstre, provizyon ve haftalık özetlerde hedef bağlantısı çalışmalı. **Orta risk, 1–2 gün.**

### G03 · P1 · Tutarı henüz belli olmayan fatura 0,00 ₺ görünüyor

- **Etki ve kanıt** — [Kayıtlı planlar](audit-evidence/quality/G03-plan.png) “Tutar bekleniyor” diyor. [Bugün](audit-evidence/quality/G03-bugun.png) ve [Planım](audit-evidence/quality/G03-planim.png) aynı vade için 0,00 ₺, [Vadeler](audit-evidence/quality/G03-odeme.png) “Tahmini” rozetiyle “Karta yansır · 0,00 ₺” gösteriyor. [Bildirim adayları](audit-evidence/quality/G02-G03-push.txt) “Yarın: Elektrik ödemesi (0,00 ₺)” ve “Bu hafta: 1 ödeme, toplam 0,00 ₺” diyor. Kullanıcı faturayı sıfır sanabilir. Kanıt sunumla sınırlı. Hatalı tahsilat veya ledger değişimi gözlenmedi.
- **Tekrar** — 26 Ekim 2026 tarihli sentetik oturumda tek aylık Elektrik planı ekle. Vade 27 Ekim, tekrar günü 27, yöntem `bank_auto`, kaynak `credit-1`, durum `bekliyor`, `amount_status=estimated`, `amount=0`. Dört ekranı karşılaştır. G02 bildirim testini sıfırla ve pozitif tahminle tekrarla.
- **Kök neden** — `src/pages/PaymentsPage.tsx:125–129,161–164` sıfırı bu durumda bilinmeyen kabul ediyor. `src/utils/obligations.ts:231,261` tahmin işaretini koruyor. `src/v2/Workspace.tsx:117–121` tutarı doğrudan geçiriyor. `src/components/finance/ObligationsCalendar.tsx:188,197` etiketi gösterse de sayıyı yazıyor. Edge ödeme sorgusu `amount_status` seçmiyor ve özette sayıyı topluyor (`supabase/functions/push-notify/index.ts:887–890,989,1242–1247,1286`).
- **Beklenti, çözüm ve kabul** — Bilinmeyen, tahmini ve kesin tutar gösterimini ortak kurala bağla. Bilinmeyen satırda “Tutar bekleniyor”, pozitif tahminde “Yaklaşık” kullan. Eksik haftalık toplamı kesin göstermeden bekleyen sayısını belirt. G02 kapsamında ayrıntısız bildirim seçilirse metin genel kalabilir. Kart talimatının nakit etkisi ve kayıt kuralları korunmalı. **Orta risk, 1–2 gün.**

### G04 · P1 · İlk çevrimdışı yenilemede boş sayfa

- **Tekrar ve etki** — Temiz Chromium profili, üretim derlemesi ve gerçek service worker ile çevrimiçi `/login` aç. `navigator.serviceWorker.ready` ve denetleyici hazır olunca Playwright ile ağı kesip yenile. [Boş ekran](audit-evidence/quality/G04-ilk.png) için gövde metni boş, [ağ kaydında](audit-evidence/quality/G04-sw.txt) altı JS ve bir CSS isteği başarısız. Ağı açıp bir kez daha yükledikten sonra aynı çevrimdışı yenilemede [giriş ekranı](audit-evidence/quality/G04-ikinci.png) görünüyor. Bu test oturum açma başarısını ölçmez.
- **Kök neden** — `src/lib/serviceWorkerRegistration.ts:5–9` ilk yükleme sonrasında kayıt yapıyor. `public/sw.js:5,43–45` yalnız kök sayfa, manifest ve ikonu önceden alıyor. Ana JS ve CSS ilk seferde denetleyiciden önce yükleniyor. Ağ kesilince HTML gelse de uygulama başlayamıyor.
- **Beklenti, çözüm ve kabul** — İlk çevrimdışı açılışta dahi ağ durumunu ve “Tekrar dene” eylemini gösteren bağımsız bir sayfa sun veya giriş için gereken sürümlü dosyaları kurulumda hazırla. Temiz ve önceden kullanılmış profilde boş ekran olmamalı. API ve oturum verileri önbelleğe alınmamalı. **Orta risk, 1 gün.**

### G05 · P3 · Geri yükleme belgesi eski yöntemi tarif ediyor

- **Kanıt ve etki** — `docs/DATA_HEALTH_ARCHITECTURE.md:329–333` ve `src/data/repositories/backupRepo.ts:78–82` eksik RPC durumunda REST ile devam edileceğini söylüyor. Gerçekte `backupRepo.ts:88–98` ve `src/utils/backup.ts:285–305` güvenli biçimde duruyor. Kurtarma sırasında operatör yanlış beklentiye girebilir.
- **Tekrar** — `npm exec -- vitest run src/utils/backup.restore.test.ts` ile eksik RPC senaryosunda hata döndüğünü, reset ve satır ekleme yapılmadığını doğrula.
- **Beklenti, çözüm ve kabul** — Belge ve yorumlar atomik çağrı zorunluluğunu, çağrı yapılamaması ile cevabı kaybolan işlemin ayrımını ve aynı dosyayla doğrulamayı anlatmalı. Mevcut davranış ve test korunmalı. **Düşük risk, 1 saat.**

### G06 · P2 · İlk açılan sekme sonraki sürüm değişimini kaçırıyor

- **Tekrar ve etki** — İki yerel service worker yanıtında yalnız önbellek sürümünü değiştir. Temiz profilde birinci kurulum sekmeyi denetlemeye başlayınca 250 TL “Market” harcama taslağı gir. İkinci sürümü `registration.update()` ile etkinleştir. [Deney günlüğünde](audit-evidence/quality/update.txt) denetleyici değişimi var, yeni sürüm düğmesi yok. Aynı deneyi ilk kurulum sonrası sayfa yenilenmişken tekrarla. [Uyarı](audit-evidence/quality/update.png) çıkıyor ve yenilemeyi iptal etmek taslağı koruyor. İlk sekme eski uygulamada kalabilir. İki durumda da taslak kaybı görülmedi.
- **Kök neden** — `src/lib/serviceWorkerRegistration.ts:5–13` işlem başında denetleyici olmamasını sabit değer tutuyor. İlk kurulumdan sonraki tüm değişimler de aynı koşulda atlanıyor.
- **Öneri ve kabul** — Yalnız ilk sahiplenmeyi sessiz geçir, aynı belge içindeki sonraki sürüm değişimini işle. Taslakta bir uyarı, temiz sayfada tek yenileme beklenir. İptal değerleri korumalı. İki farklı canlı paketle geçiş sınanmadı. **Orta risk, 0,5–1 gün.**

### Güvenilirlik incelemesinde korunan davranışlar ve sınırlar

- [Çevrimdışı kuyruk deneyi](audit-evidence/quality/G-kuyruk.txt) açık sekmede manuel kart harcaması için “250,01” girişini 250,01 TL olarak korudu. Çevrimdışıyken sıfır yazma, bağlantı dönüşünde bir HTTP 400, elle yeniden denemede aynı olay kimliği ve başarı sonrası boş kuyruk gözlendi. Tek fiziksel DB kaydını sunucu üzerinde doğrulamaz. Sekme kapanırsa kuyruk kaybolabilir. Bu sınır arayüzde ve belgede açık.
- Sentetik çıkış isteğine HTTP 500 verildiğinde Chromium yerel oturumu kaldırdı ve girişe döndü. Yakalanmamış hata olayı da oluştu. Sunucudaki oturumun sonlandırılması doğrulanmadı. Kaynakta korumalı rota, kullanıcı kimliğine bağlı sorgu anahtarları, `src/App.tsx:204–209` analitik URL süzmesi ve `src/lib/errorDiagnostics.ts` hata metni temizliği görüldü. Bunlar bağımsız RLS testi veya tüm telemetri verileri için garanti sağlamaz.
- Günlük yedek işinde şifreleme ve döküm sonu kontrolü var. Uygulama JSON dosyası şifresiz. Gerçek yedek, kullanıcı verisi veya canlı bildirim kullanılmadı. G06 yerel sürüm benzetimini kapsıyor. Canlı sürüm geçişi ve tam geri yükleme tatbikatı yapılmadı.

## Günlük kullanım, tasarım ve erişilebilirlik

### U01 · P2 · Aylık harcama ve faturalar ilk ekranın dışında

- **Tekrar ve etki** — Varsayılan ayarla [Bugün](audit-evidence/quality/0-light-390.png) → “Raporlar ve geçmiş” → “Aylık harcamalar ve faturalar”. 390×844'te ilk düğmenin üstü sayfanın 1.249. pikselinde. [Aylık özette](audit-evidence/quality/24-light-390.png) harcama başlığı 656, fatura başlığı 1.026 pikselde. İki dokunuş ve iki ayrı sayfada kaydırma gerekebiliyor. [Ölçüm](audit-evidence/quality/zoom.txt). Menü → Aylık özet yolu da iki dokunuş. Liste uzunluğu veriye bağlı.
- **Kök neden** — `src/v2/Workspace.tsx:264–267` girişini sona yerleştiriyor. `src/v2/useTodayPreferences.ts:3–14` içindeki yedi favori arasında aylık özet yok. `src/pages/DashboardPage.tsx:380–399` özet için ayrı görünüm kullanıyor. 3 Aralık'ta belirtilen günlük ihtiyaç V2'de geri plana düşmüş.
- **Öneri ve kabul** — Kullanıcı mevcut iki favoriden birini aylık özete atayabilsin. Harcama ve faturaya hedefli bağlantı ver. 390×844'te seçilen favoriden tek dokunuşla ilgili başlığa varılsın. Risk uyarıları ve mevcut tercihler korunsun. Yeni veri sorgusu gerekmemeli. **Düşük risk, 0,5–1 gün.**

### U02 · P2 · Alınan ürünün tarihi kesiliyor

- **Tekrar ve etki** — Planım → Alışveriş listesi → Alınanlar. Örnekte “100,00 ₺ · 26.10.2026 · aynı gün alındı” metni [320 pikselde](audit-evidence/quality/chromium-liste.png) “100,00 ₺ · 26.10.20…” olarak görünüyor. Chromium dokunmasız ölçümünde 207 piksel gereken metne 118 piksel ayrılıyor. Her iki temada da Chromium'da 414'e, Firefox ve WebKit'te 390'a kadar test edilen dar genişliklerde tekrarlandı.
- **Kök neden ve çözüm** — `src/pages/WishlistPage.tsx:391–397` tarih, fiyat ve karar süresini tek bir `truncate` alanına koyuyor. Tutarı ayrı tutup tarihi ve süreyi sarılabilir alt satıra al.
- **Kabul** — 320–430 pikselde tam tarih, tutar ve süre okunmalı. Geri al ve sil eylemleri görünür ve ayrı kalmalı. **Düşük risk, 0,25–0,5 gün.**

### U03 · P2 · Bazı küçük metin ve durum rozetleri düşük kontrastlı

- **Tekrar ve etki** — 390×844'te Maaş, Kartlar ve Veri kontrolü açık temada, Veri kontrolü ve Analiz koyu temada [axe-core 4.14.1](audit-evidence/quality/axe.txt) ile tarandı. Açık temada “1 kayıt” 4,46∶1, “açık bulgu” 4,20∶1. Koyu temada başarı rozeti 4,48∶1. Küçük normal metin için 4,5∶1 eşiğinin altında. Durumun hızlı okunmasını zorlaştırıyor.
- **Kök neden ve öneri** — `src/v2/v2.css:1–11` içindeki soluk yazı renkleri, `src/index.css:598` ve `src/components/ui/badge.tsx` renkli yüzeylerde farklı sonuç veriyor. Yalnız sorunlu metin/yüzey çiftlerini ayarla. Marka paleti korunsun.
- **Kabul** — Her iki temada aynı 11 ekranın taramasında bu düğümler en az 4,5∶1 sağlamalı. Rozet anlamı renk olmadan da anlaşılmalı. **Düşük risk, 0,5–1 gün.**

### U04 · P3 · Bildirim kapsayıcısının erişilebilir adı geçersiz

- **Tekrar ve etki** — [Aynı taramada](audit-evidence/quality/axe.txt) 22 görünümün 22'sinde `aria-prohibited-attr` kaydı bulunuyor. `src/components/ui/toast.tsx:139–147` genel bir div üzerine “Bildirimler” adı veriyor. Yardımcı teknoloji bu adı yok sayabilir. Tekil mesajlar zaten `status` veya `alert` rolünde. Sesli duyurunun kaybolduğu doğrulanmadı.
- **Öneri ve kabul** — Kapsayıcının adını kaldır veya anlamlı bir bölge rolü kullan. Uyarının bir kez okunması ve kapatma odağı ekran okuyucuyla doğrulansın. İlgili axe ihlali kalmamalı. **Düşük risk, 1–2 saat.**

### U05 · P2 · İşlem araması Türkçe karakterlerde menüden farklı davranıyor

- **Tekrar ve etki** — Geçmişe “Elektrik odendi” başlıklı ödeme koy. Hareketler'de “Elektrik ödendi” görünüyor. [Dört tekrarda ve iki veri boyutunda](audit-evidence/quality/perf.jsonl) “odendi” sıfır, “ödendi” bir sonuç verdi. Oysa menü “maas” ile Maaş'ı buluyor. Kullanıcı mevcut kaydı bulamayabilir.
- **Kök neden** — `src/utils/historyText.ts` gösterim öncesinde sözcüğü değiştiriyor. `src/v2/Timeline.tsx:68–72` yalnız `src/utils/searchText.ts` normalizasyonunu kullanıyor. `src/v2/Shell.tsx:48` ayrıca aksanları ve noktasız ı'yı dönüştürüyor.
- **Öneri ve kabul** — Menüdeki toleransı yalnız kullanıcı aramasına uygula. İki yazım aynı satırı bulmalı. I/İ, ı/i, ş/s ve boşluklar sınanmalı. Finansal eşleştirme, satıcı tekilleştirme ve özgün başlık değişmemeli. **Düşük risk, 0,5 gün.**

## Performans ve ölçüm

### T01 · P2 · Altın açılırken kur değerlemesi iki kez başlıyor

- **Tekrar ve etki** — Yeni belgeyle `/varliklar/altin` aç. Hazır sentetik kur ve sıfır bakım değişikliği kullan. [İstek kaydının son bölümünde](audit-evidence/quality/request.txt) aynı filtrelerle varlıklar, borçlar, hedefler ve hedef kaynakları iki kez okunuyor. Dört ilave okuma oluştu. İki defa para yazıldığına dair kanıt yok.
- **Kök neden** — `src/components/finance/RatesBanner.tsx:36–45` kendi bileşeninde son kuru tutuyor. `src/data/repositories/financeSnapshotRepo.ts:227–236` bakım sırasında bağımsız olarak aynı `src/utils/valuationSync.ts:154` işini başlatıyor. Ortak kur istemcisi bu tablo sorgularını tekilleştirmiyor.
- **Öneri ve kabul** — Aynı oturum, kullanıcı ve kur sürümü için eşzamanlı değerleme isteğini paylaş. Her iki tüketici de sonucu almalı. Soğuk açılışta dört okuma çifti dört tek okumaya inmeli. Yeni kur, manuel yenileme, hata tekrarı ve kullanıcı değişimi eski sonucu paylaşmamalı. **Orta risk, 1–2 gün.**

### T02 · P2 · V2 ana bölümleri kullanım raporunda ayrı ölçülemiyor

- **Tekrar ve etki** — Bugün → Hesaplarım → Planım → Portföyüm → Bugün → Hareketler → Bugün. [Sentetik üretim derlemesi](audit-evidence/quality/request.txt) üç sayfa olayı üretti. Sırasıyla `/`, `/analiz/detay`, `/`. Bu sayılardan Planım'ın az kullanıldığı çıkarılamaz.
- **Kök neden** — `src/App.tsx` içindeki PageTransition yalnız yolu ölçüyor. `src/app/usageStatistics.ts:5–15` aynı konuyu bastırıyor. `src/v2/navigation.ts` dört ana görünümü aynı yolun sorgu parametresiyle ayırıyor. Eski sayfa sayacı kendi belgelenmiş sözleşmesine uygun çalışıyor.
- **Öneri ve kabul** — İstatistik ekranında kapsama notu göster. Bölüm verisi gerekiyorsa sabit izin listeli bir sekme olayı kullan. Aynı bölümde kart, filtre, hash veya yazı değişikliği ek açılış üretmemeli. URL, kayıt kimliği, arama metni ve tutar gönderilmemeli. Tarihsel seriyi yeniden yorumlama. **Orta risk, 1–2 gün.**

### T03 · P2 · Büyük hareket listesinde arama her girişte tüm satırları işliyor

- **Tekrar ve etki** — Aşağıdaki [ölçümde](audit-evidence/quality/perf.jsonl) beş sorgu için ortanca süre 100 satırda 29 ms, 10.000 satırda 81 ms. En yavaş tek örnek 693 ms. Büyük örnek bir yük deneyi, gerçek kullanıcının veri büyüklüğü bilinmiyor.
- **Kök neden ve sınır** — `src/v2/Timeline.tsx:59–72,146` ay kümesini ve arama metnini her render'da tüm liste üzerinden oluşturuyor. 25 sınırı filtrelemeden sonra uygulanıyor. `src/pages/AnalysisPage.activity.tsx:75–96` klasik liste için de bazı hazırlıkları V2 dönüşünden önce yapıyor. İkinci maliyetin bağımsız payı ölçülmedi.
- **Öneri ve kabul** — Aynı veri için ay listesini ve aranabilir metni bir kez hazırla. U05 ile aynı sonuç kümesini doğrula. Aynı ortamda sırayla küçük ve büyük veri kullanarak en az 20 tekrarda girişten boyamaya süreyi tekrar ölç. Önerilen başarı eşiği büyük listede en az %25 iyileşme ve küçük listede gerileme olmaması. Eşik sağlanmazsa karmaşıklık ekleme. **Orta risk, 1–2 gün.**

### Süre ölçümlerinin yorumu

1366×768 Chromium, localhost, üretim modu, dış istekleri yakalayan test verisi. Her hücre dört tam URL açılışının ortancası. Başlangıç `goto` öncesi, bitiş ilgili içerik seçicisinin görünmesi. Bugün için `.v-today`, Hareketler için ilk satır, Kartlar için “Örnek hesap”, Analiz için “Beklenen gelir” kullanıldı.

| Ekran | 100 geçmiş satırı | 10.000 geçmiş satırı |
|---|---:|---:|
| Bugün | 1.222 ms | 1.952 ms |
| Hareketler | 1.168 ms | 1.653 ms |
| Kartlar | 597 ms | 1.279 ms |
| Analiz | 1.098 ms | 1.883 ms |

Aramada alan doldurmadan bir sonraki yerleşim okumasına süre tutuldu. Giriş değerleri “odendi”, “ödendi”, “ankar”, “ankara mar”, “elektrik”. Kayıtlar 26 Ekim 08.00 UTC'den geriye üç dakika aralıklı 100 TL'lik sentetik ödemeler. İlk kayıt Elektrik, diğerleri numaralı Ankara Market. Paylaşımlı iki çekirdek ve eşzamanlı testler süreleri etkiledi. Kartlar da yavaşladığı için açılış farkının tamamını geçmiş boyutuna atfetmek doğru olmaz. Bu değerler canlı hız, INP veya LCP ölçümü değildir.

`npm run verify` çıktısında toplam JS gzip 1.123,2 / 1.167 kB, giriş 19,1 / 22 kB, React 72,7 / 82 kB, Supabase 56,5 / 63 kB, Kartlar 49,8 kB. Örnek ortam değişkenli tarayıcı derlemesinde toplam 1.123,7 kB. PDF ve worker toplam bütçeye dahil, ilk sayfanın zorunlu yükü değiller. Rotaların lazy yüklemesi, bildirim ve geliştirme merkezlerinin gecikmeli yüklemesi korunmalı. V1 seçici üretimde kapalı. Klasik bileşenler yerel testlerde ve aylık özette hâlâ kullanılıyor. Silinmesi güvenli paket veya toplu V1 temizliği için yeterli kanıt yok.

## Alan bazında doğrulama ve sınırlar

| Alan | İnceleme ve sonuç |
|---|---|
| Banka, cüzdan, kart ve limit | Varsayılan örnekte 20.000 + 5.000 TL banka, 5.000 TL yatırım, 1.000 TL kart borcu. Nakit 25.000, varlık 30.000, net değer 29.000 TL. Ortak limitin bir kez sayılması, provizyon ve gelecek taksidin ödenebilir borçtan ayrılması testlerde geçti. Varlık kullanım etiketi nakit hesabını değiştirmiyor. |
| Ledger, düzeltme, kısmi ödeme ve kredi | [Saf denemeler](audit-evidence/quality/finance.txt) kartta +10.000 +150 −10.150 kuruş → sıfır, hesapta 42.500 −150 +150 kuruş → 425 TL. 1.000 TL ekstreden 333,33 ve 666,66 düşülünce 0,01 TL kaldı. Ödenmiş 100 ve bekleyen 200 TL taksitte tek açık taksit, 200 TL kaldı. SQL tetikleyicisi ve eşzamanlı iki DB yazarı bu testte çalışmadı. |
| Tarih, ekstre ve tahmin | 31 Ocak → 29 Şubat 2024 ve 28 Şubat 2025. 31 Aralık → 31 Ocak. Kesim 30, vade 31 için 29 Şubat ve 30 Nisan çakışmaları 31 Mart ve 31 Mayıs'a taşındı. Ay sonu kuralı korunmalı. Geçmiş tarihli ödemede kayıp yanıt tekrarı ilk tarihi korudu. Varsayım farkları F01, F05 ve R05'te. |
| Kişi, alacak, gelir, abonelik | Bağlı tahsilat, hesaba yansıtmama, işlem tekrarı, aylık tekrar, tek seferlik vade ve SMS eşleştirme mevcut testlerde incelendi. Ödeme ile banka hareketi arasındaki isteğe bağlı bağ korunsun. Sonuçlar G03 ve R01 açısından yeterli güvence vermiyor. |
| Bütçe, hedef, rezerv, günlük pay | Bütçe provizyon kapsıyor. Ekstre ve takvim farklı dönemler kullanıyor. Hedef aylık takibi birikime eklenmiyor. 26 Ekim örneğinde ay sonu 19.600 TL, günlük pay 3.920 TL. `src/pages/DashboardPage.tsx:143,286` bugünü dışarıda bırakarak en az bir gün kullanıyor. Bugünün dahil edilmesi ayrı ürün kararı. |
| Altın, döviz, hisse, diğer varlıklar | Yerel sentetik kurlar ve boş portföy ekranları, altın maliyet/stoğu, hisse hareketleri, değerleme ve bayat kur senaryoları birim testleriyle incelendi. Kur ve fiyat sağlayıcılarının piyasa doğruluğu sınanmadı. T01 okuma tekrarı var. |
| Araç, gruplar ve alışveriş | Bakımın gider ve sonraki planla bağlanması, kayıp yanıt, alınan ürün ve teklif değerlendirmesi testleri geçti. Bilgi amaçlı araç kaydı veya “Aldım” banka gideri sayılmadı. U02 bilgi kaybını gösteriyor. |
| SMS, PDF, iade ve iptal | Sentetik edge taşıması ve Playwright ile SMS hatası, tekrar gönderimi, iade adayları, eşleşme ve kategori incelemesi çalıştı. [Yanlış kart](audit-evidence/quality/pdf-5432.png) uyarısı görüldü. [Doğru kartta](audit-evidence/quality/pdf-1234.png) yinelenen iki taksit ve gelecek 6.000 TL bilgisi doğrulandı. Gerçek PDF baytları Chromium'un yazdırma çıktısından üretildi. Ekstre yeniden kurulmadı. Başka banka biçimleri ve üretim SMS teslimi sınanmadı. |
| Rapor ve gizlilik | Takvim ayı, ekstre, dönem karşılaştırması, rapor pencereleri ve varlık dağılımı incelendi. Gizli modda karşılaştırma grafiği ve ana göstergelerde tutar kaldırılıyor. Başlık ve bildirim istisnaları G01–G02. Dışa aktarılan tüm PDF, JSON veya panoya kopyalanan içeriklerin gizli olduğu varsayılmamalı. |
| Dayanıklılık | Yükleme sırasında yanıltıcı ilk bakiye verilmemesi, kısmi defter hatasında aramanın korunması, kayıt öncesi SMS bekleme, çift tıklama ve belirsiz yanıtta aynı makbuzla doğrulama örnekleri geçti. G04 ve G06 farklı service worker yaşam döngülerini ele alıyor. |

### Doğrulanmamış şüpheler ve karar gerektiren noktalar

- `src/utils/activityFeed.ts:144–155` otomatik satırları süre ve eşit tutarla gizliyor. İki farklı hesapta aynı tutarlı bağımsız işlem örneği gerçek SQL olaylarıyla doğrulanmadan veri kaybı denemez. Tümü ve tek defter görünümü ayrı karşılaştırılmalı.
- `src/app/useFinanceSnapshot.ts` bakım hatasını sıfır değişikliğe dönüştürüyor. Bakım başka bir kaynağı değiştirdikten sonra başarısız olursa ekranda eski veri kalması olası. Sunucu yazısı ve normal önbellek yenilemesi birlikte ölçülmedi.
- Teknik olarak gizleme tercihi uygulama içi. G02'nin kilit ekranına yansıması işletim sistemi ayarına bağlı. G06'da kayıt kaybı görülmedi. Cihazda arka plana geçiş, ekran döndürme ve PWA klavye davranışı yeniden denenmeli.
- Kontrol kataloğu bütün izin kombinasyonlarını, silme dallarını, gerçek cihazları ve banka formatlarını tüketmiyor. Kullanıcılar arası RLS, eşzamanlı ödeme, geri yükleme ve gerçek giriş için ayrı yerel Supabase gerekecek. Canlı veriler, gerçek bildirimler ve üretim istatistikleri kullanılmadı.

## Tekrarlama ve kalite kapıları

[Sentetik tekrar örnekleri](audit-evidence/quality/deneyler.txt) #346 için bağımsız test tariflerini ve giriş verilerini içeriyor. Tarih 26 Ekim 2026 09.00 UTC, F01 için 2 Kasım öğlen. Standart kaynak `tests/e2e/audit-fixtures.ts`. Dış istekler yerel yanıtlarla karşılandı. İzole çalışma ağacında bağımlılıkları kilit dosyasından yükleyip aşağıdaki kontroller çalıştırılabilir.

```bash
npm ci
npm run verify
PLAYWRIGHT_PORT=4182 npm run test:e2e -- --workers=2 --timeout=70000
VITE_SUPABASE_URL=https://example.supabase.co VITE_SUPABASE_ANON_KEY=test-anon-key npm exec -- vite build
npm run preview -- --host 127.0.0.1 --port 4174 --strictPort
```

- [Yerel sonuçlar](audit-evidence/quality/checks.txt) — 21 koruma testi, 208 dosyada 2.074 test, %95,62 satır ve %86,10 dal kapsamı. Kapsam Vitest yapılandırmasındaki kaynaklarla sınırlı. Lint, üretim bağımlılık denetimi, derleme ve boyut bütçesi geçti. İlk çalıştırmada bulunmayan Deno kullanıcı dizinine kuruldu. Son `npm run verify` çalıştırması [altı Edge işlevinin tip kontrolü](audit-evidence/quality/edge.txt) dahil geçti.
- Geliştirme sunucusundaki tam Chromium paketinde 196 senaryodan 191’i geçti, 5’i ortam koşulu nedeniyle atlandı. Bunlar yerel giriş, istemci tanılama kaydı, iki hedef kaynağı senaryosu ve kart harcamasının gerçek ledger etkisi. Paket yerel klasik arayüz ve V2 senaryoları içeriyor.
- Üretim kipindeki ayrı 44 Chromium testinin 43'ü geçti. `tests/e2e/statement-review.spec.ts:7–10` kaynak modülünü değiştirerek düz metni PDF gibi veriyor. Derlenmiş sürümde bu URL yüklenmediği için ilk test başarısız oldu. Her iki ekstre testi de V2 geliştirme sunucusunda geçti. Ayrıca [derlenmiş sürümde gerçek sentetik PDF denemesi](audit-evidence/quality/probes.txt) kart ve satır kontrolünü doğruladı. Test ortamı farkı ürün hatası sayılmadı.
- Yerel test ile CI farklı kapılar. Gerçek Supabase sıfırlama, SQL değişikliği, canlı yedek, PR, push, CI ve dağıtım yapılmadı.

## Ürün fırsatları

Bunlar doğrulanmış hata sayısına dahil değildir. Finansal düzeltmelerden sonra küçük deneylerle değerlendirilebilir.

| Karar | Deney | Başarı ölçümü |
|---|---|---|
| Önümüzdeki maaşa kadar ne kadar harcayabilirim? | Mevcut nakit kartında rezerv, tampon ve belirsiz vade satırlarını isteğe bağlı aç. | Kullanıcı tutar farkını başka sayfaya gitmeden açıklayabilsin. |
| Bu hareket zaten işlendi mi? | SMS, PDF, iade ve ödeme kanıtını aynı satırın ayrıntısında göster. Sadece kanıtlı eşleşmeyi öner, kendiliğinden finans kaydı yazma. | Kayıt aramak için açılan ekran sayısı ve hatalı eşleştirme sayısı. |
| Haftalık kontrolü nerede bıraktım? | Mevcut inceleme merkezi ile işlem takibinden açık kalan ilk işe geri dön. | Tamamlama süresi ve ilgisiz uyarıyı yeniden görme oranı. |

## Önerilen uygulama sırası

1. **Faz 3a** — R01, R02 ve R08 için önce giriş → önizleme → istek regresyonları. F02 ve F06 ile asgari tahmin ve ödemenin anlamını hizala. Mevcut kayıtları otomatik düzeltme.
2. **Faz 3b** — F01, F03, F04, F05 ve G03 için ortak nakit olayları ve kapsam testleri. Geçmiş kayıtları güncellemeden okuma katmanında çalış. G01 ve G02 için gizli mod kabulünü aynı kalite kapısına al.
3. **Faz 4** — R03–R07, U05. Önce taslak koruması, sonra yenileme ve İstanbul günü, son olarak filtre ve hedefler. Liste konumu, hash, geri/ileri ve odak için regresyon ekle.
4. **Faz 5** — U01–U04. Mevcut renk, tipografi ve beşli gezinmeyi koru. Gerçek telefonda kısa ekran, güvenli alan, klavye aç/kapa ve ekran okuyucu kontrolü yap.
5. **Faz 6** — Öncelikle G04 ve G06. Ardından T01–T03 ve G05. Ölçümle desteklenmeyen paket temizliği veya toplu bileşen değişikliği yapma.
6. **Faz 7** — Her düzeltmenin negatif örneğini ve eski davranışları birlikte çalıştır. İlgili backlog, AI dizini ve alan belgelerini aynı değişiklikte güncelle. Tam doğrulama, Playwright, gerekli gerçek yerel PostgreSQL/RLS ve CI kapıları geçmeli. Gerçek DB düzeltmesi gerekirse olay geçmişini değiştirmeden ters kayıt ve doğrulanmış makbuz yolunu kullan.
7. **Faz 8** — Yalnız ayrı yayın onayından sonra mevcut PR ve otomatik dağıtım hattı. Önizleme, yedek ve geri dönüş hazırlığı, ardından canlı giriş ve salt okunur görünüm kontrolü. Bu denetim yayın onayı değildir.

## Uygulama ve doğrulama

Bu bölüm onay sonrası yerel değişiklikleri izler. Yukarıdaki bulgular ve ekran görüntüleri #346 başlangıcını anlatır. Sonraki sürümün davranışı aşağıdadır. Üretim yayını yapılmadı.

| Kimlikler | Değişiklik | Regresyon kanıtı |
|---|---|---|
| R01, R02, R08 | Maaş girişi nokta ve virgülü ham metin olarak alır. Çoklu grup hataları sıfıra dönüşmez. Yeni payda boş giriş sıfır, düzenlemede geçersizdir. | `auditInputRegression.test.ts`, `v2-quality-flows.spec.ts` |
| F01, F05 | Bugünün maaşı ikinci defa bakiyeye eklenmez. Planlı kart taksidinin tahmini nakit vadesi ayrı gösterilir. | `dashboardUpcoming.test.ts`, `v2-finance-quality.spec.ts` |
| F02, F06 | Arşivsiz kartın asgari oranı limit kademesinden gelir. İşlem özeti seçilen tutarı izler. | `PaymentContextSummary.test.tsx`, `v2-finance-quality.spec.ts` |
| F03, F04 | Nakit çıkışı hesaplanırken kartla ödeme kanıtı taşınır. Bütçe yalnız banka kanıtlı SMS kopyasını ayırır. | `realizedCashFlow.test.ts`, `budgetAlerts.test.ts`, `v2-finance-quality.spec.ts` |
| R03, R04, R05, R06, R07 | Enter taslak kontrolünü çalıştırır. Yenileme işlem geçmişini içerir. Gün ve ay İstanbul'a göre, kart borcu yönü nakitten ayrı gösterilir. Döngü hedefi açılır. | `activityFeed.test.ts`, `v2-quality-flows.spec.ts` |
| G01, G02, G03 | Açıklamalarda tutarlar maskelenir. Push mesajlarında ad ve tutar kaldırılır. Bilinmeyen fatura tutarı ile kesin sıfır ayrılır. | `DataHealthPage.components.test.tsx`, `pushAutomation.test.ts`, `FlowAmount.test.tsx`, `ObligationsCalendar.view.test.tsx` |
| G04, G06 | İlk çevrimdışı erişimde kurtarma sayfası gösterilir. Güncelleme taslak varsa bekler. | `serviceWorker.test.ts`, `serviceWorkerRegistration.test.ts` |
| G05 | Atomik geri yükleme ve belirsiz yanıt davranışı belgelendi. | `backup.restore.test.ts` |
| U01, U02 | Aylık harcama ve faturalar favori olabilir. Alınanlar satırında tarih ve karar süresi sarılır. | `v2-quality-ux.spec.ts` |
| U03, U04 | Kontrast ve bildirim bölgesi düzeltildi. | `v2-quality-ux.spec.ts`, `toast.test.tsx` |
| U05, T03 | Menü ve hareket araması aynı aksan toleransını kullanır. Ay ve metin listesi yazarken yeniden hazırlanmaz. | `searchText.test.ts`, `v2-quality-ux.spec.ts` |
| T01 | Bakım ve kur bandı eşzamanlı değerleme işini oturum ve kur sürümüne göre paylaşır. | `valuationSync.test.ts`, `financeSnapshotRepo.test.ts` |
| T02 | Beş sabit bölüm adı eklenir. Önceki sayfa sayımı korunur. | `usage.test.tsx`, `supabase/tests/usage_insights.sql` |

### Kapanış sonuçları

- Altı kritik bulgunun kabul örnekleri geçti. Maaş girişinden çıkan istek 50.000 TL, iki ödeme yolunda da asgari 4.000 TL, ertesi günün nakit tahmini −4.000 TL. Kartla ödenmiş fatura için acil fon hedefi 6.000 TL, SMS/PDF eşleşmesinde bütçe kullanımı 500 TL.
- Tam yerel doğrulamada 21 koruma testi ve 2.121 Vitest testi geçti. Satır kapsamı %96,19, dal kapsamı %86,48. Üretim bağımlılık denetimi sıfır açık bildirdi. Altı Edge işlevinin tip kontrolü geçti.
- Tam Chromium paketinde 213 senaryodan 208’i geçti. Yerel Supabase girişi, istemci hata günlüğü, iki hedef kaynağı senaryosu ve kart harcamasının ledger etkisi için gerekli ortam ayarları nedeniyle 5 senaryo atlandı. R01–R08 için yedi akış ayrıca Firefox ve WebKit WPE üzerinde geçti. İki temadaki 22 görünümde U03 ve U04 ihlalleri giderildi. Takvim ve hesap düğmelerindeki görünür etiket ile erişilebilir ad uyumsuzlukları ayrı gözlemler olarak test günlüğünde yer alıyor.
- T01 için boş bakım değişikliğiyle soğuk Altın açılışında sekiz değerleme okuması dörde indi. T02 için beş izinli sekme adı üretim kipinde sentetik taşıma üzerinden gözlendi. Yeni migration ve izin testi gerçek PostgreSQL 17.12 üzerinde, gerekli kaynak tabloları ve rollerle kurulan yalıtılmış veritabanında geçti. Tam Supabase imajını Docker açarken disk alanı tükendi. Tüm migration zinciriyle seed, bağlı beş senaryo ve uzak CI yayın öncesi doğrulamada bekliyor.
- T03 için aynı sistem Chromium'unda önceki ve sonraki üretim derlemelerinde 100 ve 10.000 satır için birer ısınma turunun ardından dönüşümlü 20 tur ve tur başına beş sorgu ölçüldü. Girdiden yerleşim okumasına ortanca süre 100 satırda 11 ms’den 10 ms’ye, 10.000 satırda 17 ms’den 12 ms’ye indi (yaklaşık %29). Bu yerel ölçümün süresine Playwright komutları da dahil.
- Kilit ekranında tüm cihazlar genel bildirim alır. Cihaza özgü ayrıntılı bildirim seçeneği eklenmedi. G04 ve G06 gerçek yerel service worker ile doğrulandı. Fiziksel telefonda klavye, ekran okuyucu ve kilit ekranı için elle kontrol bekliyor. Düzeltmeler geçmiş finansal kayıtları yeniden yazmaz. Üretim yayını ayrıca onay gerektirir.

[Son test kayıtları](audit-evidence/quality/son-kontroller.txt) · [Önce ve sonra performans ölçümleri](audit-evidence/quality/son-olcumler.json)
