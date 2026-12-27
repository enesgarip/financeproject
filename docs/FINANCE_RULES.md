# Finance Rules

İki SMS metni doğrulanamıyorsa alternatif kanıt yalnız sabit eşleştirme tutarı ve vade günü tam uyduğunda geçerlidir. Aynı kullanıcı, kart, tarih, işyeri ve tutarda aynı dakika açılan iki tek çekim SMS provizyonu gerekir. İlkine bağlı ödeme iptal edilen kopyayı gösterirken diğeri tam tutarla kesinleşmiş olmalıdır. Her iki işlem için kart geçmişi kontrol edilir. Tek bir benzersiz eşleşme yoksa bağlantı değiştirilmez.

Finans özeti, iptal edilmiş bir kart talimatı harcamasına tek bir geçerli karşılık bulursa eşleşme bağlantısını okuma sırasında çözer. Aynı kullanıcı, kart, tarih, tutar ve işyeri gerekir. İki farklı DenizBank şablonunda SMS metni özeti, kart son dört hanesi ve saniye hassasiyetinde işlem zamanı doğrulanır. Başka plana bağlı, belirsiz veya kanıtsız harcama kullanılmaz.

## Varlık kullanım etiketi

`assets.usage_label` isteğe bağlı tek seçimdir: `spendable` (Harcanabilir), `emergency` (Acil durumda kullanılabilir), `long_term` (Uzun vadeli). NULL / eski kayıtta eksik alan Belirtilmedi gösterilir. Bu etiket değerleme, likidite, rezerv, hedef ve harcanabilir tutar hesaplarını değiştirmez. Altın defteri dahil varlık kartından yalnız bu alan güncellenir; miktar ve değer korunur. Yedek/restore mevcut dinamik kolon sözleşmesiyle alanı taşır.


9 Kasım: `docs/AUDIT_REMEDIATION_2026-11-09.md`. Manuel hareket, transfer,
varlık al/sat, katkılı değer, rezerv ayırma ve JSON restore kalıcı UUID/hash
makbuzuyla doğrulanır. Makbuz/domain aynı transaction, reset/restore sonrası
replay no-op. Rezerv/veri eksikse satın alma kararı verilmez; gelecek ay
tabanı tampon+rezervdir. Bağlı hedefte tam kaynak/çıpa çözümü gereklidir.
TL 1 kuruş toleransı korunur; gram/çeyrek 4 haneli miktardır. Altın her türde
kronolojik stok kontrolünden geçer; eski ledger otomatik düzeltilmez.


8 Kasım ikinci paket: `docs/LINKED_FINANCE_WORKFLOWS.md`.
Kaydedilmiş girişi alacağa bağlamak yalnız açık TL alacağını azaltır;
classify_account_income hareketi tek kez tüketir, hesabı tekrar artırmaz.
Maaş/transfer/diğer etiketi bilgi amaçlıdır; maaş/karşı hesap yazmaz.
Otomatik eşleşmiş SMS tekrar tahsil edilmez. complete_car_service rapor
gideri/etiket/km/sonraki planı makbuzla atomik yazar; para hareketi üretmez.
Altın alımı/hesap/hedef birleşimi kapsam dışıdır.

8 Kasım: liste içi Aldım finansal harcama üretmez. Aylık hedef kaydı toplam
birikime eklenmez. Kategori bütçesi yalnız cari takvim ayı/tüm kartlarda
düzenlenir; kullanım provizyonları kapsayan `buildBudgetUsage` hesabıdır.
Çıpalı limit, açık bilgilendirmeyle sabit limite geçer. Para/ledger hesapları
korunur. Sözleşme: `docs/SIMPLIFICATION_FLOWS_2026-11-08.md`.

SMS geçmişinde aynı kullanıcı, SMS işlem kimliği, tür, durum, özet, tutar ve hata bilgisine sahip bildirimler son 20 kayıt içinde birlikte gösterilir. Teslim sayısı finansal kayıt sayısı değildir. Türkçe karakter ve saat eki desteği kaynak olay kimliğini değiştirmez.

## Yapı Kredi gelen transfer SMS'i (2026-11-07)

`parse-sms`, B016 kodlu `52***047 hesabiniza ... TL FAST/HAVALE/EFT odemesi
gelmistir. Guncel Bakiye ... TL GG/AA/YYYY HH:mm:ss B016` biçimini destekler.
Giriş tutarı işlem tutarıdır; güncel bakiye muhasebe hareketi/otomatik bakiye
düzeltmesi değildir. Maske ve maskeli gönderici adı aynen taşınır, tarih
Türkiye saatiyle (`+03:00`) yazılır. Bu biçim saniyeli olmalıdır.

Maskeli numara, yalnız adı Yapı Kredi olarak normalize edilen **banka**
hesabında (cash hariç), görünür önek (en az 2 hane) + son ek (en az 3 hane)
ile tam numaraya veya aynı kayıtlı maskeye eşlenir. Yıldız sayısı gerçek
gizlenen hane sayısı kabul edilmez; maskeyi silip `52047` aramak yasaktır.
Tek aday gerekir; aynı maskenin birden çok hesap/kullanıcıya uyması reddedilir.
`SMS_OWNER_USER_ID` mevcut sahiplik filtresidir. Hesapta tam numara veya SMS
maskesi ve Yapı Kredi banka adı kayıtlı olmalıdır; IBAN'dan hesap no türetilmez.
Maskeli gönderici adı kişisel borç/alacak kimlik kanıtı sayılmaz. Banka hareketi
işlenir; kişisel kayıt kapatılmaz. Normal DenizBank eşlemesi ve service-role
RPC imzası korunur. Aynı kaynak olay tekrarında bakiye/ledger/geçmiş yinelenmez.
Eski SMS veya geçmiş bakiye tahminle geriye dönük değiştirilmez.

## Aylık hedef alışkanlığı (2026-11-07)

Kaynak sözleşme: `docs/GOAL_MONTHLY_TRACKING.md`. Aylık takip toplam hedef
ilerlemesinden bağımsızdır; finansal değer/rezerv/ledger yazmaz. Gram/çeyrek
hedefte açıkça seçilen altın defterinin tüm ilgili tür alımları gerçek işlem
ayında sayılır; TL elle izlenir. Satış düşülmez, fazla miktar devretmez.
Elle girilen aylık toplam otomatik toplamın yerini alır; 0 geçerlidir.
Plan değişikliği önceki ayların miktar/birimini yeniden yorumlamaz.
Takip öncesi eksik/kayıtsız geçmiş başarısızlık sayılmaz; cari ay bitmeden
eksik gerçekleşme beklemede kalır. Yeni tablolar kullanıcı/sahiplik korumalıdır
ve JSON export/transactional restore/reset kapsamındadır.

Last reviewed: 2026-11-07

4 Kasım otomasyon sözleşmesi: `docs/AUTOMATION_FIXES_2026-11-04.md`.
Tek harfli parça içeren kişi adı SMS'te otomatik borç/alacak eşlemesi değildir;
kanıtsız kayıtta banka hareketi sürer, kişisel kayıt değişmez. Başarılı/tekrar
finansal yollar korunur, geçmiş tahminle yazılmaz. Günlük hedef fotoğrafı eksik
kaynak/fiyatı sıfır saymaz; gerçek sıfır yazılır. Net değer ve hedef başarı
izleri ayrıdır. Maaşa eşit transfer ipucu sayılmaz; kalan tutar benzerliği
kesin maaş/işveren kanıtı değildir ve otomatik rezerv/maaş yazımı üretmez.
UI/edge aylık vade aynı saf tekrar kuralını kullanır. Bildirim tekilliği cihaz
bazlı SQL claim'dir; belirsiz dış teslim kör tekrar edilmez. Bakım alt hatası
başarı sayılmaz. Kullanıcı JSON export'u dışındaki private işlem hash'i ayrı
DB felaket kurtarma yedeğinde korunur; reset/JSON restore sözleşmesi değişmez.
Bu düzeltmeler yerelde doğrulandı; yayın [PR #285](https://github.com/enesgarip/financeproject/pull/285) üzerinden izlenir.

İkinci tur kabulü: `docs/SCENARIO_UX_FIXES_2026-11-03.md`.
Arşivli kartın dönem içi vadesi gerçek kesimden gelir; eski açık ekstrenin
ödenmesi bunu değiştirmez. Arşivsiz eski kovadaki muhafazakâr ayrım korunur.
Ödeme drawer'ındaki beş RPC kullanıcı + UUID + canonical payload hash'iyle
aynı transaction'da tekilleşir. Aynı kimlik/farklı payload reddedilir; başarısız
transaction makbuz bırakmaz. Hash makbuzu reset/restore'da korunur, Auth
silinince silinir. Ham tutar/kişi/hesap bilgisi makbuzda ve finans yedeğinde yoktur.
İstemci belirsiz sonucu aynı kimlik/alanlarla doğrular; yeni ödeme ayrı niyettir.
Tam kişisel/ekstre ödemesinde de girilen TL tutarı açıkça gönderilir; eski
ekranın tam tutarı güncel kalanı aşıyorsa reddedilir, null ile farklı tutara dönüşmez.

## Senaryo denetimi kararları (3 Kasım 2026)

- Harcanabilir tutarın kalan çıkışı bu ayın kayıtlı yükümlülüklerine ek olarak
  önceki aylardan açık ödeme, gerçek kredi taksiti, kalan açık ekstre ve kişisel
  borçları; ayrıca vadesiz açık kişisel borçları içerir. `remainingOutflow` cari
  ayda bu kapsamı taşır. Ödenmiş/kapalı kayıtlar ve vadesiz alacaklar katılmaz;
  kayıtsız geçmiş aylık tekrarlar üretilmez. Forecast bu yükü ilk ay bir kez taşır.
- Scheduled taksit gerçek `due_month` gününün ait olduğu kesim ve ödeme
  tarihinde nakitten çıkar. Kesim sonrası gün sonraki ekstreye gider; vade
  kesimden büyükse ödeme aynı ay olabilir. Aylık özet ve forecast bu hesabı
  `scheduledCardCashOutflow` üzerinden paylaşır. Kart döngüsü ikinci kez eklemez.
  Posted taksit zaten mevcut kart kovasındadır; tekrar sayılmaz. Ödemeler takvimi
  nominal taksiti kendi gününde kart yükü/nakit etkisi sıfır olarak göstermeyi sürdürür.
- Ekstre projeksiyonunda kart talimatı yalnız bekliyorsa, başlangıç/bitiş
  penceresinde ve gerçekleşeceği günün ait olduğu kesimde sayılır. İlk dönem
  abonelik/talimat medyanı eklememe kuralı korunur.
- Borcu bulunan kartta kesim/son ödeme günü eksikse harcanabilir rakam ve günlük
  harcama önerisi doğrulanmış olarak sunulmaz. Karar ve alınacaklar değerlendirmesi,
  planlama artan-para önerisi, rapor ve asistan da bunu gözetir. Hafif kontrol
  takvim eksikliğini uyarı sayar.
- Hedefin tekil varlık, kategori ve tüm-varlık kaynakları varlık kimliklerinin
  birleşimidir; örtüşme miktarı ikiye katlamaz. Banka + kasa ayrı kaynak anlamını
  korur. Aynı tutar form önizlemesi ve kayıtlı hedefte kullanılır.
- Altın maliyeti tarih sıralı ağırlıklı ortalama havuzudur. Satış önce maliyeti
  bilinen miktarı o andaki ortalamayla azaltır; satış fiyatı kalan maliyete girmez.
  Sonraki alış yalnız kalan havuza eklenir. Fiyatsız miktar toplamda kalır;
  maliyet uydurulmaz. Tarihsiz açılışlar önce, aynı gün alışlar satışlardan önce
  işlenir. Özet ve grafik aynı havuz kuralını kullanır; grafik yalnız tarihli
  satırları çizer, farklı altın türlerinin maliyet havuzları karışmaz.
- Kısmi döviz/altın borcu miktarı `numeric(38,26)` hassasiyetinde saklanır ve ara
  dört hane yuvarlaması yapılmaz. TL ödeme/kalan değer iki ondalıktır; sabit kurda
  yeniden değerleme kalan değeri korur. Eski yuvarlanmış miktarlar otomatik
  yeniden yazılmaz; geçmiş kanıtla mutabakat gerekir.
- Snapshot bütün açık ekstreleri ve son N ödenmiş arşivi döndürür (varsayılan
  N=120). Tarih/PK sıralaması kararlıdır. REST fallback aynı kapsamı kullanır;
  açık arşivler, taksitler ve kısmi ödeme kanıtları sayfalanır. Herhangi bir sayfa
  hatası kısmi bir başarı sonucu sunmaz.
- `parseNumber` ASCII ve Unicode eksi işaretini, işaretli Türkçe binlik yazımı
  korur: `−1.234` = −1234, `−1.234,56 TL` = −1234,56.

Kanıt, migration ve açık gözlemler: `docs/SCENARIO_FIXES_2026-11-03.md`.

## Kategori harcaması dönemleri

3 Aralık Özet yüzeyi: `MonthlySpendingPanel` aynı takvim ayı hesabını tüm
banka hesapları/kredi kartları için kullanır; ekstre görünümüne geçiş veya
harcama formülü değişikliği yoktur. Etiket "kayıtlı harcama"dır: uygulamada
olmayan hareketler ve ayrı harcama kaydı bulunmayan planlı ödeme geçmişi bu
toplamdan üretilemez. Fatura planının tutarı ayrıca eklenmez. Fatura paneli
cari ayın plan durumudur; harcama ayı seçimi bu panelin ayını değiştirmez.
Eşleşme vade ayından, manuel ödeme mevcut geçmiş sözleşmesinden okunur;
gerçekleşmiş tutarı bilinmeyen ödemede mevcut plan tutarı kullanılmaz.

Analiz'deki Kategori harcaması varsayılan olarak her kredi kartının güncel
ekstre dönemini kullanır. Tüm kartlar seçimi ortak tarih aralığı varsaymaz;
her kartın başlangıç/kesim tarihi görünür. Vade günü kategori dönemi için
gerekmez. Kesim günü eksik kart toplam dışında ve adıyla uyarılır. Kesim
günü henüz arşivlenmemişse o döneme dahildir; aynı gün arşiv varsa yeni dönem
açılır. Gelecek tarihli kayıtlar güncel harcamaya eklenmez.

Geçmiş ay, o ayda **kesilen ekstrelerdir**; ödeme tarihi/ödendi durumu harcama
dağılımını değiştirmez. Kayıtlar gerçek arşiv bağıyla seçilir; bugünkü kesim
gününden geçmişe eşleme yapılmaz. Önceki arşiv yoksa dönem başlangıcı bilinmiyor
denir. Kartın o ay arşivi yoksa sıfır ekstre sayılmaz, eksik kapsam belirtilir.
Banka ekstre tutarı ile kategori kayıt toplamı farklıysa faiz/iade/düzeltme
ve eksik ayrıntı olasılığı açıklanır; fark için kategori üretilmez.

Ekstre görünümünde kesinleşmiş tek çekimler ve posted/paid çocuk taksitler
sayılır; taksitli parent'ın alışveriş toplamı tekrar eklenmez. Scheduled
taksitler, provizyonlar ve iptal parent'a bağlı çocuklar dışarıdadır.
Takvim ayı görünümü kesinleşmiş alışverişin **toplam tutarını işlem ayında**
sayar; çocuk taksitleri tekrar eklemez, banka hesabı harcamaları da seçilebilir.
Dönem içinde ödenmiş bir SMS kaydı aynı kart, gün, kuruş tutarı ve satıcıyla
doğrulanmış ekstrede tek bir karşılık buluyorsa PDF kaydı bir kez sayılır.
Belirsiz eşleşmeler geçmişteki satırlar üzerinden gösterilmeye devam eder.
Bu nedenle takvim ayı ile ekstre kategorileri ve borç kovaları aynı sayı olmak
zorunda değildir. Bütçe kullanımı ve limit önerileri de aynı banka kanıtını
`budgetExpenses` üzerinden uygular (F04). Kanıtlanmış SMS/PDF çiftinde yalnız
SMS kopyası hesap dışında kalır. Üçüncü aday, farklı satıcı veya eksik ekstre
kanıtında otomatik eleme yapılmaz. Bütçe, kategori harcamasından farklı olarak
provizyonları da içerir. Örneğin tekilleşmiş 500 TL harcamada 800 TL limitin
300 TL'si kalır. Yeni bir 100 TL provizyon bu kalanı 200 TL'ye indirir.

Tam kategori geçmişi snapshot sınırlarından bağımsız olarak sayfalanır.
Herhangi bir tablo/sayfa hatası toplamı gizler ve yeniden deneme sunar.
Uygulamada kayıtlı olmayan banka hareketleri bu görünümden üretilemez.
Kaynak: `src/utils/categorySpending.ts`, `src/data/repositories/analysisRepo.ts`.

## Scope

This file records the current business rules inferred from the codebase. If code and this file diverge, update both intentionally.

## Money and Formatting

- Monetary values are stored as exact `numeric` in the database; float issues exist only in JS. Ledger tables store signed integer kuruş (`amount_kurus bigint`).
- All money rounding/comparison goes through `src/utils/money.ts`: `roundTL`, `equalsTL`, `moneyDiffers`, `greaterThanTL`, `diffTL`, `toKurus`/`toTL`, `sumTL`. These compare at kuruş precision after rounding.
- Ad hoc tolerances are FORBIDDEN: do not write bare `Math.round(x*100)/100` or a `±0.01` comparison tolerance. If two amounts should be "equal", use `equalsTL`/`moneyDiffers`; import-matching tolerances have their own dedicated owner (`src/utils/importMatch.ts`).
- Amounts are displayed in Turkish locale.
- **Net değer ve kişisel alacaklar (bilinçli karar, 2026-08-25'te belgelendi):**
  `buildFinancialPosition.netWorth` kişisel ALACAKLARI (`debts.direction =
  'borç_verdim'`) varlık saymaz — tahsili belirsiz bir sözü servete yazmak
  net değeri iyimser şişirirdi (ihtiyatlılık). Alacak iki yerde ayrı yaşar:
  nakit AKIŞINDA beklenen gelir (`buildMonthlyCashFlow.receivableIncome`,
  `personal_receivable` yükümlülük kalemi) ve borç panellerinde ayrı satır.
  **3 Kasım 2026:** Bu beklenen tahsilat harcanabilir paraya eklenmez.
  `CashFlowSummary.spendableIncome` yalnız kalan maaşı içerir; `expectedIncome`
  ve `projectedCash` alacaklı plan/projeksiyon alanları olarak kalır.
  Tahsilat kaydedilip hesap/nakit bakiyesine geçtiğinde harcanabilir tutara
  yalnız bu bakiye üzerinden girer; kısmi tahsilatta açık kalan pay eklenmez.
  Borç tarafı (`borç_aldım`) ise net değerden DÜŞÜLÜR — asimetri bilinçlidir:
  borcun ödeneceği kesin, alacağın tahsili değil.

## Alınacaklar değerlendirmesi (2026-10-13)

- Kaynak `src/utils/wishlistPlan.ts`; peşin senaryo hesabı mevcut
  `buildPurchaseImpact` üzerinden yapılır. Tahmini fiyat alım anında nakitten
  düşer ve etkisi sonraki aylara taşınır. Liste her ürünü ayrı değerlendirir.
- Bu ay harcanabilir = likit + alacak hariç beklenen gelir (`spendableIncome`) − kalan yükümlülük − tampon −
  kasa rezervi. Alım sonrası harcanabilir bu tutardan fiyatın çıkarılmasıdır.
  Beklenen gelir bugün eldeki nakit sayılmaz: peşin fiyat mevcut likidi aşıyorsa
  zorlayıcı, bugünkü tampon + rezerv tabanını bozuyorsa en az dikkat sonucu çıkar.
- Altı aylık projeksiyonda negatif bakiye zorlayıcıdır; tampon + rezerv
  tabanının altı dikkat sonucudur. İlk karşılanan ay bir tahmindir; daha sonraki
  ayların sorunsuz olacağını veya gün içi likiditeyi garanti etmez. Model kayıtlı
  yükümlülükleri bilir, gelecekteki yeni harcamaları tahmin etmez.
- Alım sonrası bu ay harcanabilir eksiye düşüyorsa veya zaten eksideyse
  zorlayıcı yorumu verilir. Bu listeye özgü yorum, Alsam mı? hesabının mevcut
  kart/taksit sınıflandırmasını değiştirmez.
- Fiyat yoksa değerlendirme yoktur. Snapshot/kasa rezervi doğrulanmamışsa veya
  taksit/ekstre/ekstre ödemeleri şeması eksikse değerlendirme gösterilmez.
- Eklemedeki üç soruluk test `src/utils/wishlistIntent.ts` içindedir: temel iş,
  uygun alternatif ve ertelemenin somut etkisi. Sonuç düşünme desteğidir;
  bütçe sonucunu değiştirmez, kayda yazılmaz ve alışverişi engellemez.
- Alındı işareti ve bu değerlendirmeler para hareketi üretmez. Kart/taksit
  senaryosunun ayrıntılı değerlendirme yeri mevcut Alsam mı? ekranıdır.

## Assets

- Cash assets use category `Nakit`.
- Asset estimated worth is normalized into TRY with `estimated_value_try`.
- Non-TRY assets may still be represented through an estimated TRY value for summaries.
- Existing assets can be bought or sold from the Assets page through
  `trade_asset_with_account`.
  - Buy requires a selected `banka_karti`, debits that account, and increases the
    asset's TRY value. If quantity is supplied, the asset amount also increases.
  - Sell requires a selected `banka_karti`, credits that account, and decreases
    the asset's TRY value. If quantity is supplied, the asset amount also
    decreases.
  - Stock (`Hisse`), fund (`Fon`), and non-TRY cash trades require quantity so
    the source holding amount moves with the bank-account cash leg. This is
    mandatory for auto-valued FX because the next rate sync derives value from
    `amount`.
  - Sell decreases the asset's TRY value **proportionally to the sold quantity**
    (full sale → 0; cash proceeds may exceed the proportional value — that is
    realized profit, not an error). Quantity-less sales still decrease by amount.
  - Since `20260908180000` a `Hisse` trade with quantity also appends a
    `stock_trades` row (kind buy/sell, unit price = cash / quantity, source
    `trade_rpc`) in the same transaction. The `assets` row stays the canonical
    position; `stock_trades` is history. Rows entered manually on the Borsa page
    only feed the ledger — no cash or asset movement.
  - Ledger-managed gold asset rows stay outside this flow; gold is managed from
    the Gold page/ledger.

Varlıklarda toplu silme Altın ve altın defteri hariç yalnızca seçili türdeki görünür kayıtlardan onaylananları kaldırır. Satış oluşturmaz ve banka bakiyesini değiştirmez. stock_trades kayıtları korunur, bağlı değer geçmişi ve hedef kaynak bağlantıları silinir.

## Market Rates & Auto-Valuation

Altın ekranı özeti `src/utils/goldHoldings.ts` tarafından üretilir. İşlem
defteri varsa mevcut `summarizeGold` miktar/maliyet hesabı esas alınır; yoksa
bağımsız (`source != gold_ledger`) altın varlıkları gram/çeyrek bazında
birleştirilir. İki kaynak aynı özete toplanmaz. Varlık özetinde canlı alış
kuru yoksa son kayıtlı TRY değeri kullanılır ve ekranda belirtilir; defterde
kur yoksa eder bilinmiyor olarak kalır. Maliyeti kayıtsız miktar, miktar ve
edere dahil; ortalama maliyet/kâr hesabının dışındadır. Kayıtlı ayarlar tüm
işlemlerin meta bilgisidir; elde kalanın ayara göre dağılımı veya ayara göre
fiyat düzeltmesi iddia edilmez. Ayarsız kayda varsayılan 22/24 ataması yapılmaz.
Bu sunum hesap/banka/ledger yazma davranışını değiştirmez.

Gold and foreign-currency holdings, debts, and savings goals can derive their
TRY value from live market rates instead of a hand-typed `estimated_value_try`.

- Rate source: public truncgil v4 feed (`USD`, `EUR`, `GBP`, `GRA` = gram gold,
  `CEYREKALTIN` = quarter gold), fetched client-side on app open and via a manual
  "Yenile" button. The feed sometimes truncates its long JSON tail, so the parser
  (`src/utils/marketRates.ts`) falls back to tolerant per-symbol extraction.
- The `auto_valued` flag (on `assets`, `debts`, `savings_goals`) records opt-in.
  Only auto-valued rows are recomputed; existing manual rows are never overwritten.
- Quantity is the source of truth: gold uses `amount` (gram/piece), FX uses the
  foreign `amount`. `estimated_value_try` is a cached projection refreshed on each
  rate load (`syncAutoValuedRows`) so dashboard, summaries, and settlement RPCs
  keep reading an up-to-date stored value.
- Valuation side: holdings and receivables use the buying price (Alış); obligations
  you owe (`borç_aldım`, gold/FX debts) use the selling price (Satış).
- Symbol mapping: asset gold `unit='gram' → GRA`, `unit='adet' → CEYREKALTIN`;
  cash/`doviz` use the currency code; debt `gram_altin → GRA`,
  `ceyrek_altin → CEYREKALTIN`.
- If a rate is missing or the feed is offline, the stored `estimated_value_try`
  is used as a fallback.

## Expense Contexts and Cars

- Araç, evcil hayvan ve etkinlik/proje satırları saf raporlama annotation'ıdır; ledger, kart borcu, net değer veya nakit akışı yazmaz.
- Kartla ödenen gerçek gider `card_expenses` içinde kalır ve yalnız `car_id` veya `context_id` ile etiketlenir. Kart-dışı gerçek gider ilgili manuel tabloda tutulur; aynı gider iki kaynağa birden girilmez.
- Yakıt tüketimi ardışık kilometreli dolumlar arasında full-to-full ölçülür. İlk kilometreli dolum baz noktasıdır; tek başına tüketim üretmez.
- Araç TCO'su birleşik gider merceğinin takvim-yılı toplamıdır; günlük maliyet yıl içinde geçen gün sayısına bölünür.
- Hatırlatıcı tamamlandığında tekrar aralığı varsa hedef ileri taşınır; yoksa aktif listeden kaldırılır. Bu işlem finans geçmişini değiştirmez.

## Cards: Core Model

Detailed field transitions are documented in `docs/CARD_DEBT_TRANSITIONS.md`.
Treat that file as the card-debt mutation source of truth when changing card
RPCs, page actions, dashboard math, or data-health checks.

Credit card debt is conceptually split into visible payable/planning parts:

- `statement_debt_amount`: already billed, payable amount
- `current_period_spending`: posted spending in the current period but not yet statemented
- `provision_amount`: pending/provisional spending
- scheduled future installment amount: future credit-card installment planning

Current code expects:

`debt_amount >= statement_debt_amount + current_period_spending + provision_amount`

When there are scheduled future card installments, the expected difference is the future installment amount. The future installment rows are planning rows inside card debt; they must not be added as a second independent debt bucket.

This relationship appears in both card page logic and dashboard/data-health checks.

Bank “current debt” and app total card debt are not interchangeable. A bank may
show current debt as zero after payment while future installments remain. Bank
snapshot reconciliation therefore uses the total remaining card burden including
future installments, changes only `debt_amount`, and leaves the statement,
current-period, and provision buckets intact. Recording the actual payment is a
separate action tied to the bank account that funded it.

If an old aggregate card payment left posted rows without a settlement marker,
a later full current-period payment may classify the historical excess without
another cash movement. This is allowed only when the excess exactly equals all
unallocated rows before the active statement-cycle start; otherwise payment is
rejected and nothing changes.

## Shared Credit Limits

- Hesaplar ve kartlar toplamında kullanılan limit, gruplardaki `debt_amount`
  toplamıdır; provizyon ve gelecek taksit zaten bu yükte yer alır, yeniden eklenmez.
- Kullanılabilir toplam her grubun `max(0, limit − debt)` tutarlarının toplamıdır.
  Bir grubun aşımı başka grubun kullanılabilir limitini azaltmaz; aşım ayrı gösterilir.
- Toplam kullanım oranı kullanılan toplam / tekilleştirilmiş toplam limittir;
  kart yüzdelerinin ortalaması değildir. Limit tanımsızsa oran verilmez, kısmi
  limit kapsamı açıklanır. Bunlar uygulama kayıtlarından hesaplanan tutarlardır.

- Cards may share a limit through `limit_group_name`.
- Group limit is treated as the max `credit_limit` among cards in the same group, not the sum.
- Group debt is the sum of grouped cards' `debt_amount`.

## Card Statement Rules

From `src/utils/cardStatement.ts`:

- statement logic applies only to `kredi_karti`
- `statement_day` and `due_day` are required for statement-derived calculations
- statement date is the next statement day on or after transaction date
- period start is the day after the previous statement date
- period end is the statement date
- due date may fall in the same month or next month depending on `due_day <= statement_day`

Statement archive behavior:

- `card_statement_archives` tracks a monthly card statement with `period_year`, `period_month`, and `status`
- one user/card/month can have only one statement archive
- statement status is `open` until paid, then `paid`
- `cut_card_statement` is idempotent for one user/card/month
- statement amount is the posted current-period spending at cut time
- cutting a statement links posted card expenses and posted card installments through `statement_archive_id`
- statements are cut automatically the day **after** the statement day (like banks), so the statement day's own spending is included; the dashboard/cards page calls `cut_due_card_statements` on load and the daily `pg_cron` job runs it server-side. There is no manual "cut statement" action.
- PDF aktarımında bankanın kesim günü dahildir. Uygulamanın daha geç kestiği
  ödemesiz geçici arşive bağlanmış sonraki hareketler kendi kayıtlarıyla açık
  döneme döner. Ödeme kaydı veya daha yeni banka doğrulaması olan arşiv korunur.
- statement/current movement imports match existing app expenses primarily by amount and same-or-near date, not by identical merchant text. Matching tuning lives in one shared owner, `src/utils/importMatch.ts`: the amount tolerance is `max(5 TL, 1%)` of the larger amount, the near date window is 3 days, and the loose window extends to 7 days where a match additionally REQUIRES compatible descriptions (blind amount-only matching is allowed only in the near window with a single candidate). This lets the user keep personal descriptions while avoiding duplicate imports when bank posting dates drift by a few days.

## Scheduled Card Maintenance (server-side)

A daily `pg_cron` job runs `run_scheduled_card_maintenance()` so time-based card
transitions happen on the correct day even if the app is never opened. The
scheduling was installed best-effort (skipped silently if the extension is
unavailable) and its production runs were unobservable; since 2026-08-25 the
daily `push-notify` GitHub cron (07:00 İstanbul) also calls the RPC as an
observable second belt — its result lands in the workflow response body. The
RPCs are idempotent, so a possible double run is safe.

- It impersonates each credit-card user (sets the JWT `sub` claim) and calls the
  existing, audited RPCs — `post_due_card_installments`,
  `cut_due_card_statements`, and `post_card_provision` — so there is no
  duplicated money logic.
- Statement cutting is idempotent (one archive per user/card/month); the client
  still calls `cut_due_card_statements` on app open as an immediate fallback.
- Scheduled card installments keep the transaction day as their due date. They
  become `current_period_spending` only after that exact date passes. Maintenance
  posts due rows before statement cutting; the statement cut then bills rows on
  or before the boundary and leaves later due dates in the new period.
- Provisions still pending after a threshold (default 7 days) are treated as
  cleared and posted into the current period. This is the one transition that
  mutates state on an assumption; it is logged to `transaction_history`.
- The function is intentionally **not** granted to `authenticated` (it would let
  one user trigger maintenance for everyone); only the scheduler runs it.

## Card Payment Rules

On the cards page:

- Minimum payment hint follows the BDDK tier (2024-09-26, decision 10970): credit limit
  at or below 50.000 TL → 20%, above → 40%. Single source:
  `minimumCardPaymentRate` in `src/utils/financeObligationRules.ts`; the drawer
  applies it via the intent's `minimumPaymentRate`. The base is the statement
  bucket only (K7 — dönem içi harcamanın asgarisi olmaz).
- Due-date warning badges ("Son ödeme yaklaşıyor" / "Gecikmiş") arise ONLY from
  an OPEN statement's due date (`getOpenStatementDueDate`); the `due_day`
  calendar fallback is informational display only — uncut current-period
  spending has no due date (denetim 2026-08-12 §2).
- Loan installments are paid strictly in order: `pay_loan_installment` rejects
  paying installment N while a lower-numbered installment is still `bekliyor`
  (banks collect in sequence). The cash-free "Geçmişi ödendi say" flow does not
  go through this RPC and is unaffected.

- payable card debt excludes provision and future scheduled installments:
  - `payableDebt = max(0, statement_debt_amount + current_period_spending)`
- user should not pay more than payable posted debt
- provision must post before it becomes payable debt
- card debt payments must debit a `banka_karti` source account
- the preferred credit-card payment flow is paying an open statement with `pay_card_statement`
- statement payment debits a `banka_karti`, uses the archived statement amount,
  reduces card debt, and marks only the statement paid; linked installment rows
  remain a schedule and are not mutated by payment
- direct card debt payment is legacy/manual behavior and should not be the primary installment flow

## Planned Payment Settlement

- A planned payment can be settled from a bank account, a credit card, or
  “Nakit / hesap dışı”.
- Bank-account settlement debits the selected account; credit-card settlement
  creates posted card spending and increases card debt/current-period spending.
- “Nakit / hesap dışı” advances or closes the planned payment and writes an
  auditable transaction-history row, but changes no tracked account balance or
  credit-card debt. It is intentionally limited to `pay_payment`; card debt,
  statements, loans, and personal debts still require their existing account
  source.

## Card Expense Rules

- card expenses can be `provision`, `posted`, or `cancelled`
- cancelled expenses should not count toward budget alerts
- installment expense creation may generate `card_installments`
- single-installment data is treated differently from multi-installment planning and is checked in data health
- `card_expenses.transaction_fingerprint` is generated from card, date, amount,
  normalized description, and status. It is a coarse similarity signal for import
  reconciliation and Data Health, never proof of a duplicate and never a uniqueness
  key; it must not change card debt or ledger balances by itself.
- `card_expenses.source_event_id`, namespaced by user and `source`, is the retry
  idempotency key. Reusing it returns the existing expense without repeating card,
  installment, ledger, payment, or transaction-history effects. A matching coarse fingerprint alone cannot suppress a new charge.
  For TL card SMS, `record_card_sms_delivery` serializes both the caller ID and
  the SHA-256 of the whitespace-normalized message. For the two DenizBank TL purchase templates with second precision, the hash instead uses the last four digits, full timestamp, exact whitespace-normalized merchant and two-decimal TRY amount. Matching deliveries
  share a single expense even after cancellation or a change in caller ID.
  The clipboard uses the same hash. Account and FX paths keep their own rules.
- Credit-card-funded `bank_auto` payments are informational; BM-5 removed the
  proactive automatic poster. SMS creates the real expense once, then the same
  evidence matcher used by imports advances the plan. A late SMS may still bind
  a legacy generated expense when merchant/date/amount identify a unique row.
  Equal amounts without compatible merchants never identify an automatic bill.
- Data Health reports same-fingerprint card expenses and possible
  duplicates by same card/date/status/amount plus similar or blank descriptions.
  These are review signals, never automatic deletes. The user compares the exact
  candidate IDs; a confirmed duplicate is reversed by the canonical
  `cancel_card_expense` domain transition.

Current movement reconciliation:

- DenizBank internet-banking movement PDFs are an intra-period reconciliation source, not a statement cut.
- The movement export has two column layouts. `Kart No` / `Kart Tipi` appear only
  when the card has linked supplementary or virtual cards; a single-card product
  omits both columns entirely. Parsing treats them as optional, so `cardNo`,
  `cardType`, and `cardLastFour` can be empty. They are display-only detail: the
  target card comes from the import screen selection, never from the row.
- `Bekleyen İşlem` rows import as `provision`; `Dönem İçi` spending rows import as `posted`.
- `Hesaptan Ödeme` rows are not imported as card expenses.
- `Taksitli Satış` rows are matched to existing installment rows by amount,
  installment number, derived date, and description. **`scheduled` rows are
  matchable**: the installment the bank is charging this period is exactly the
  one sitting unposted in the plan, so excluding them made every follow-up month
  miss its plan and create a duplicate. The derived date allows a few days of
  slack for the month-end shift (Jan 31 + 1 month), which the exact installment
  number and amount keep safe. Unmatched rows can
  be selected after the user enters the total installment count; the importer
  then creates a first-installment plan or a mid-plan carryover without
  renumbering the bank's installment sequence.
- The total installment count is not in the PDF, so the user types it. When an
  existing plan on the same card matches the row by monthly amount and
  description, the import screen pre-fills that count and warns that a different
  number opens a second plan for the same purchase. This hint is deliberately
  looser than the match rule (it ignores installment number and due date) and is
  advisory only — the user still decides.
- Review screens show the app's spending history for the detected period, keep matched bank/app record pairs collapsed by default, and leave missing rows unselected until the user chooses which rows to import.
- Importable rows are selected by a stable per-row key instead of array position,
  so identical-looking bank rows can be selected one by one.
- Import writes use PDF text hash + canonical row-content hash + same-content
  occurrence ordinal as `source_event_id`. Reimporting one source row is idempotent,
  while two identical rows in the same PDF have different occurrences and remain two
  legitimate transactions; reordering non-identical parser output does not change IDs.
- A current-movement PDF is transaction evidence, not an independent total-debt
  snapshot. Rebuilding the open period from it must not record a synthetic
  zero-drift debt reconciliation; "bankayla mutabık" requires a real bank amount.
- Statement PDF import is an authoritative, atomic replacement through the PDF's
  statement date. All validated rows are included; unknown installment counts
  must be confirmed first. Paid/current-settled evidence and movements after the
  statement date are preserved. Current-movement import remains non-destructive
  matching because it does not contain an independent total-debt snapshot.
- Imports use `add_card_expense` for ordinary card spending so card debt, provision/current-period fields, ledger events, and transaction history stay under the audited mutation path.
- If a missing bank row matches a still-open planned payment by amount and due/movement date, the import uses `pay_payment_from_card_import` instead. This creates the card expense on the bank row date and advances/closes the planned payment, preventing the same bill from remaining as a separate pending obligation.
- DenizBank statement installment rows show the original purchase date even for
  later installments. Import derives the current installment due date as
  `original date + (installment_no - 1 months)` before creating carryover or
  clean-import installment rows; otherwise future installments can be pulled into
  the current statement too early.

## Card Installment Rules

From `src/utils/cardInstallmentCalendar.ts` and page logic:

- scheduled installments are summarized by `due_month`; the column name is
  legacy, and the value is now the exact installment due date rather than always
  the first day of the month
- installment calendar defaults to upcoming months from the current month
- only `scheduled` installments count in scheduled-total style calculations
- `posted` installments represent already-posted/consumed rows after their due
  date has passed
- when a multi-installment card expense is created or a provision is posted, only
  installment rows whose exact due date is on/before today are posted immediately;
  later rows stay scheduled
- credit-card installments are not separate debt
- the unpaid installment total is informational/planning data and must not be added on top of card debt
- posted installments become payable as part of the card statement
- paying the linked statement closes only the statement archive; installment
  rows remain an informational schedule and are not mutated by payment
- paying the full current-period balance before statement cut records a
  `card_current_settlements` allocation, marks due posted installments `paid`,
  and prevents the allocated movements from entering a later statement;
  future scheduled installments remain scheduled
- credit-card installments are not manually paid; manual payment is limited to the card's statement/current-period debt
- locked installments, meaning paid or linked to a statement, should not be edited from the UI
- during authoritative statement replacement, the PDF creates only the
  current/future open-plan suffix and records the completed prefix in the
  parent note; synthetic paid history is not recreated. Since K1
  (`20260810130000_statement_import_reuse_plan.sql`), the server-side carryover
  path reuses an existing preserved parent when exactly one same-card parent
  matches by installment count, identical description, and paid/settled
  history; otherwise a new parent is created.
- Data Health checks that each linked installment date equals the original
  transaction date plus `(installment_no - 1)` months; legacy first-of-month
  dates and other structural plan drift navigate to the canonical parent-plan
  editor. Generic REST writes must not mutate child amount/count/date/lifecycle
  or invent missing historical rows without parent/sibling locks and bank truth.

## Bank Account / Transfer Rules

- `cards.card_type = 'banka_karti'` izlenen likit hesap bakiyesidir;
  `account_kind = 'bank'` banka hesabını, `account_kind = 'cash'` fiziksel nakit
  cüzdanını belirtir. Eski/default satırlar `bank` kabul edilir.
- Nakit cüzdanı ayrı bir finans motoru değildir: ödeme, manuel hareket,
  hesaplar arası aktarım ve `account_ledger` invariant'ları banka hesabıyla aynıdır.
  UI'daki “Takip dışı (bakiye değişmez)” ise bilinçli olarak hiçbir izlenen
  bakiyeyi değiştirmez (RPC notlarında eski “Nakit / hesap dışı” adı korunabilir).
- Authenticated clients cannot insert directly into `card_ledger` or
  `account_ledger`; signed kuruş authority is trigger/correction-RPC owned.
- Manual account inflow/outflow updates one account balance and writes `transaction_history`.
- Banka↔banka, banka↔nakit ve nakit↔nakit aktarımı `transfer_between_accounts` kullanır:
  - source and target must both be `banka_karti`
  - source and target cannot be the same account
  - source balance must be enough for the transfer amount
  - source balance decreases, target balance increases, and one `transfer` history row is written

## Transaction History Rules

Detailed history side effects are documented in `docs/TRANSACTION_HISTORY.md`.
Treat `transaction_history` as the user-facing activity feed, not the accounting
source of truth. Balance/card-debt invariants come from ledger tables, card
fields, statement archives, and trigger/RPC rules. New finance mutations should
write history in the same database transaction as the state change, with the
public RPC owning the feed row.

## Budget Alert Rules

From `src/utils/budgetAlerts.ts`:

- budget alerts are month-based
- alerts compare monthly budget rows to active card expenses in the same month
- cancelled card expenses are ignored
- status rules:
  - `over` if spent exceeds limit by more than `0.01`
  - `warning` if usage is at least `80%`
  - `ok` otherwise
- UI-relevant alert list currently filters out `ok`

## Payments

- payments can be one-off or monthly recurring
- recurrence types currently include `none` and `monthly`
- payment status is mainly `bekliyor` or `ödendi`
- marking a payment paid can use a bank card or credit card:
  - bank cards decrease `current_balance`
  - credit cards create a posted `card_expenses` row and increase `debt_amount` plus `current_period_spending`
- DenizBank imports use `pay_payment_from_card_import` for manual planned payments. Automatic card bills keep the real bank description in `card_expenses` and link that existing expense through `reconcile_card_payment_expenses`, without another charge.
- `src/utils/financeObligationRules.ts` owns the small shared helpers for payment
  occurrence and cash impact; both monthly cash-flow and dated obligation
  projections use those helpers.
- A payment instructed to a credit card (BM-5 "bilgilendirme modu":
  `payment_method = 'bank_auto'` with a selected `auto_source_card_id`,
  `paymentUsesCreditCard`) is informational for cash flow: its cash impact for
  the month is 0 (`paymentCashOutflowAmount`), because the money leaves as card
  debt, and the real bank outflow happens when that card's statement is paid.
  Its nominal amount still exists as a liability (see below).
  This informational treatment applies only when the source card is a CREDIT
  card: when the caller supplies the card list (`buildCreditCardIdCheck`) and
  the `auto_source_card_id` points to a bank account, the payment counts as a
  normal cash outflow (Faz D, 2026-08-12). Without a card list the old
  assumption (source = credit card) is kept.
- dashboard monthly load includes:
  - one-off payments due in the month
  - recurring monthly payments whose occurrence lands in the month
- monthly cash-flow summaries derive payment/card/loan/debt buckets from the
  normalized obligation projection. Card statement debt is counted when payable;
  current-period card spending is counted on the open period's statement due date
  — derived from the card's statement period when no statement is pending
  (`statement_debt = 0` and no open archive), or the cycle after when a statement
  is already pending (so the pending statement and the open period never collide).
  If the statement day has passed and that statement was paid early, the old due
  date is not reused for new current-period spending; the spending moves to the
  next cycle's due date. Scheduled card installments remain a card load, not an
  immediate bank-cash outflow.
- UI labels must preserve the same split: "Nakit çıkışı" / "Kart ödemesi"
  means bank cash impact, while "Kart harcaması" means card consumption on
  `card_expenses.spent_at`. Do not merge them into one "gider" bucket or card
  spending will either look missing or be counted twice when the statement is paid.
- The payments-page planned-load calendar also summarizes by obligation cash
  impact. Card-funded automatic payments and scheduled card installments can
  appear on their calendar date as card load, but they must not increase "Ay
  yuku" or "Net etki" cash totals.
- Balance-sheet liabilities include every pending one-off payment at its nominal
  amount, including card-funded ones. Funding method changes cash timing, not the
  existence of the liability. Monthly recurring payments remain cash-flow load.
- Payments-page monthly paid counts come from `transaction_history` rows whose
  source is `payments`; a recurring row merely having advanced into next month is
  not proof that it was paid in the current month.

## Değişken fatura ve abonelik eşleştirmesi (2026-10-15)

16 Ekim görünürlük eki: Planlı ödemeler ve Analiz aboneliklerinde aylık banka
eşleşmesi ay etiketi, gerçek işlem günü ve gizlilik maskeli tutarla gösterilir.
Ay `payment_due_date` üzerinden belirlenir; geç gelen banka hareketi sonraki
ayın eşleşmesi sayılmaz. Yeni kayıtta `matched_card_expense_id`, eski SMS
RPC'sinde açık "SMS ile eşlendi" + banka hareketi/Vade tarihçe sözleşmesi
kanıttır. Manuel ödeme, sonraki vade veya işyeri/tutar benzerliği kanıt değildir.
Bağlı harcama iptali ve ödeme geri alma başarı durumunu kaldırır; sonraki
dönemin ödemesi geri alınınca önceki ay eşleşmesi bozulmaz. Yüklenmeyen/hatalı
veri "eşleşme yok" diye sunulmaz. Takvim ayı liste rozetine yansır; Analiz bu
ayı gösterir. Sıradaki vade ayrıca etiketlenir.
Snapshot'ın 25 aylık tarihçe penceresi dışındaki ve ilk sınır ayındaki eksik
kanıtta "geçmiş tam yüklü değil" denir (SMS önceki ayın son gününe düşebilir).
O ay için bulunan kesin eşleşme kanıtı yine gösterilir.

Aylık kredi kartı `bank_auto` planları otomatik takip edilir; listede ve ortak
yükümlülük yüzeylerinde manuel ödeme eylemi sunulmaz (`action=null`). Manuel
planlar, tek seferlik ödemeler ve eski banka hesabı kaynaklı planlar korunur.
Nominal tutar, `cashImpactAmount`, matcher/RPC, ledger ve şema değişmez.

- Saf kural `src/utils/paymentMatching.ts`; SQL ikizleri
  `private.payment_match_key`, `payment_provider`, `payment_description_matches`
  ve `payment_matches_expense` içindedir. Türkçe harfler katlanır; kısa “Su”
  başlığı her işyeriyle uyumlu kabul edilmez.
- Otomatik eşleştirme yalnız kullanıcıya ait kredi kartına açıkça bağlı,
  bekleyen `bank_auto` planlarda çalışır. Kart + kurum/açıklama + sıradaki
  vadeye ±7 gün gerekir. Kaynak SMS/PDF/hareket importu veya kaynağı eski
  sürümde boş kalmış gerçek kart harcamasıdır; iptal/taksit ve eski ödeme
  tarafından üretilen satırlar dışarıdadır. Gelecek tarihli harcama kanıt olmaz.
- Su, elektrik, doğalgaz, internet ve tanınan mobil telefon kurumlarının
  `estimated` planlarında tutar değişebilir. Diğer planların eski 5 TL tutar
  penceresi korunur. `match_amount` varsa kuruşu kuruşuna eşitlik gerekir.
- Ödeme formunda isteğe bağlı `match_merchant` (bankadaki kurum),
  `match_reference` (açıklamada ayrı parça olarak bulunması gereken abone no)
  ve `match_amount` (ayırt edici sabit tutar) vardır. Aynı kurumda birden fazla
  hesap/plan veya bir dönemde birden fazla banka satırı varsa tahmin yapılmaz;
  abone numarasıyla tekilleştirilmelidir. Telefon başlığının kime ait olduğu
  tutardan çıkarılmaz.
- Ortak `APPLE.COM/BILL` açıklamasında hizmet adı tek başına yeterli değildir.
  Kullanıcının onayladığı mevcut iCloud ve ChatGPT planlarına migration ile
  sırasıyla 169,99 TL ve 499,99 TL `match_amount` ayarı eklenir. Eski fiyatlar
  ve diğer Apple harcamaları bunlarla eşleştirilmez. Fiyatlar matcher'a sabit
  gömülmez; formdan değiştirilebilir. Eski yedek geri yüklenirse bu isteğe bağlı
  ayarlar NULL olabilir; eşleştirme mevcut plan tutarını kullanır.
- `reconcile_card_payment_expenses()` uygulama bakımında, import sonrasında ve
  otomatik plan kaydedildiğinde çalışır. Mevcut sıradaki dönemden başlayıp yalnız
  kesintisiz kanıt bulunan ayları ilerletir; boş geçmiş ay atlanmaz. Başka ayın
  ödemesi veya kullanıcının genel “ödedim” beyanı banka satırı yerine yazılmaz.
- Her eşleşme tek transaction'da bir `payment` geçmişi ekler; gerçek tutar ve
  banka günü korunur, sonraki aylık plan aynı gün (kısa ayda ay sonu) ve son
  gerçekleşen tutarla `estimated` kalır. Bitişten sonraki dönem açılmaz.
  `matched_card_expense_id` ve `payment_due_date` tekillikleri retry'ı korur.
  Kart, harcama, hesap bakiyesi ve ledger değişmez. Bağlantı kart ekstresinin
  nakitle ödendiğini göstermez; fatura/abonelik kart harcamasını tanımlar.
- Abonelik radarı aynı kart ve açıklamada son altı ayın en az üç ayında tekrar
  ister. Tanınan fatura kurumlarında ayda tek satır varsa ±%15 kısıtı kalkar;
  normal alışverişte korunur. Mevcut aylık planıyla uyumlu gider ikinci kez
  sayılmaz. Ortak Apple açıklamasından otomatik hizmet/abonelik uydurulmaz;
  adı belli ödeme planları gösterilir.
- Kanıt: `supabase/tests/variable_bill_matching.sql`,
  `src/utils/paymentMatching.test.ts`, abonelik/aktivite/nakit akışı regresyonları.

## Ekstrelerden abonelik keşfi (2026-10-18)

`src/utils/subscriptionDiscovery.ts` finansal projeksiyondan ayrı öneri modelidir.
Son altı takvim ayında aynı kart/normalleştirilmiş işyerinde en az iki farklı
ay, 25–38 gün aralığı aranır. İki ay “Olası abonelik”, en az üç ay “Güçlü aday”
der; bu kesin abonelik kanıtı değildir. Market/yakıt gibi alışveriş kategorileri,
taksitler, provizyonlar, iptal/negatif/sıfır hareketler ve planın kendisinden
üretilmiş kayıtlar kanıt olmaz. Tekrarlayan aynı kimlik tek sayılır.

Keşif katmanında `IYZICO /AMAZONPRIMET` Amazon Prime adıyla, Supercell'in
kısaltılmış/tam `fsprg` işlemci son ekleri aynı işyeriyle eşleştirilir.
Kimliği eksik fatura/telefon tekrarının kurumunda mevcut plan bulunuyorsa
kanıtsız yeni plan önerilmez; belirsizlik gösterilir. Bu ad eşleştirmeleri
kanonik banka/SMS ödeme matcher'ını veya geçmiş eşleşme kanıtını değiştirmez.
Yeni planın banka işyeri alanı keşif takma adını değil, özgün banka açıklamasını
taşır; banka matcher'ı ile yeniden eşleşebilir.

Noktalama farkları ve bilinen şehir/ülke son ekleri normalleştirilir. Sabit fiyat
dizisi ek alışverişten ayrılır; isimli dijital işyerinin aynı gün devam eden
fiyat değişimi son tutarla önerilir. Değişken fatura yalnız ayda tek hareketle
değerlendirilir. Apple aynı tutar ve yakın günlerde ayrı izlenir; hizmet adı
uydurulmaz. Supercell gibi dönemlik paketler aylık sözleşme kabul edilmez;
aylık plan oluşturulması kullanıcı doğrulaması gerektirir.

Plan karşılaştırması aynı kredi kartına bağlı aktif banka talimatlarında
yapılır. Mevcut planla uyumda “Zaten kayıtlı”, tek seferlikte “Tekrar tanımı
eksik”, çoklu eşleşmede belirsizlik gösterilir. Apple tutar eşleşmesi kesindir.
Mevcut Apple planının aynı güne gelen eski fiyatı da belirsiz sayılır; ikinci
hizmet gibi eklenemez.
Kullanıcı hizmet adını/günü inceler ve aylık tekrarı doğrular. Kayıttan önce
planlar yeniden okunur; var olan plan kopyalanmaz. Tek seferlik kayıt
düzeltmesi yalnız tekrar/gün/vade/bitiş metadata'sını günceller. Yeni plan
`bank_auto` + kredi kartı bağlı, son tutarı `estimated`, dijitalde ayırt edici
tutar ve işyeriyle oluşturulur. Bu eylem banka ödeme/harcama/ledger kaydı yazmaz.
İşlem tarihi kanıtı geçmişte değiştirilmez.

Analiz tüm aylık planları ve ayrı aday listesini gösterir; plan toplamı yalnız
kayıtlı aylık ödemelerdir. Başarılı PDF aktarımından sonra aynı yüzey açılır;
tarama hatası ekstre başarısını geri almaz. İkincil tarama hatası “aday yok”
değildir ve tekrar denenir. Harcamalar sayfalanarak eksiksiz okunur. Yeni
keşif adayları otomatik olarak `buildSubscriptionSummary`, nakit akışı veya
ekstre projeksiyonuna eklenmez; önceki üç aylık finansal tahmin sözleşmesi
aynıdır. İki aylık/belirsiz yeni öneriler ancak planlandıktan sonra yük olur.

## Tüm kartların ekstre tahmini

Kredi kartları özetindeki üç aylık toplam, `projectUpcomingStatements`
sonuçlarının `projectAllCardStatements` ile kesim ayına göre birleştirilmesidir.
Kartların ilk/ikinci/üçüncü ekstreleri farklı aylara düşebilir; sıra numarasıyla
toplanmaz. En yakın gelecek kesim ayından başlayan üç takvim ayı gösterilir.
Bu kesim ayıdır; son ödeme ayı değildir. Her kartın ilk kesiminde dönem içi
harcama + planlı taksit, sonraki kesimlerinde taksit + mevcut abonelik/talimat
kuralı aynen kullanılır; ilk dönemde abonelik yeniden eklenmez. Toplamlar
`sumTL` üzerinden kuruş hassasiyetindedir. Kesilmiş ekstre borcu, yeni serbest
harcama, provizyon ve faiz toplama girmez; gerçek ekstre daha yüksek çıkabilir.
Eksik kesim/vade bilgili kredi kartı dışlanır ve kısmi kapsam açıkça belirtilir;
yükleme/hata/erişilemeyen taksit verisi doğrulanmış sıfır olarak sunulmaz.
Yeni abonelik keşfi adayları bu toplamda da kullanıcı planlamadan yük olmaz.

## Salary

- `salary_history` records the monthly net salary amount that becomes effective
  on `effective_date`; it is not a one-off deposit history.
- Monthly cash-flow summaries count one salary income for the target month using
  the salary record effective by that month's end.
- Forward cash projections repeat the salary each month until a newer effective
  salary record applies. A future salary record does not affect earlier months.
- "Current salary" consumers (`getCurrentSalary`) also require
  `effective_date <= today`; an all-future salary history has no current salary.
- Salary trend comparison (`getSalaryTrend`) is consumed only by the Salary
  page (`/varliklar/maas`); the dashboard no longer shows it.
- The daily cash calendar shows upcoming obligations and cash impact; it does
  not create a daily salary deposit event from `salary_history`.

## Loans

Ödenmemiş taksitlerin toplamı faiz ve masrafları içerebilir. Veri sağlığı kalan borcu, taksit adedini ve durumu kayıtlı taksit planıyla karşılaştırır. İlk girilen kredi tutarı geri ödemeye üst sınır oluşturmaz. Aktif ve kalan taksitli bir kredide plan eksikliği ayrıca bildirilir.


- loans may be tracked with explicit `loan_installments`
- if explicit installment rows do not exist, dashboard logic falls back to legacy monthly summary fields on the loan row
- normal app flow should pay a loan installment through a selected `banka_karti` source account; it should not be marked paid as a visual-only action
- a loan should align with:
  - `remaining_amount`
  - `remaining_installments`
  - `status`
  - installment row state when installment rows exist
- Editing a loan schedule may rewrite or remove only pending installments.
  Already-paid installment due dates, amounts, payment metadata, and extra rows
  are historical facts and must be preserved.

## Loan Affordability (removed)

The loan-affordability calculator (`loanAffordability.ts`) was removed from the
app; there is no affordability decision surface anymore.

## Debts / Receivables

- `borç_aldım` behaves like money owed by the user
- `borç_verdim` behaves like receivable income
- debts may be TRY, FX, gram gold, or quarter gold in type
- summaries often use `estimated_value_try`
- open receivables are shown as expected collection and are not added to net worth until collected
- uncollected receivables are excluded from spendable cash; recorded collections enter through the updated account/cash balance
- an open receivable with a due date can be deferred one calendar month; this changes only `due_date`, never its amount, status, balance, or ledger

### Kişisel ödeme/tahsilatta hesap etkisi

Ödeme ve tahsilat çekmecesinde **Hesap bakiyesine işle** kutusu varsayılan
boştur. Boşken `settle_personal_debt` çağrısı `p_skip_account_move=true`
gönderir: hesap seçimi gizlenir ve hesap kimliği `null` gönderilir; bakiye ve
hesap ledger'ı değişmez. Hiç banka hesabı eklenmeden de kayıt yapılabilir.
Kutu işaretliyken hesap seçimi görünür ve zorunludur. Eski istemciden/SMS
eşlemesinden hesap kimliği gelirse sahiplik doğrulanmaya devam eder.
SMS arama/seçme veya hareket eşleme gerekmez. İşaretlenirse hesap bakiyesi
ödeme yönünde azalır, tahsilat yönünde artar. Her iki durumda tam tutar
kaydı kapatır, kısmi tutar kalan değeri/miktarı azaltır; borç/alacak işlem
geçmişi korunur. Seçili hesap ve hesap etkisi kayıp yanıtta aynı ödeme
makbuzuyla tekrar doğrulanır.

Önceki sürümden kalan belirsiz SMS bağlantıları aynı hareket ve makbuzla
sonuçlandırılır. Mevcut bağlantı RPC'leri ve hesap hareketlerinden gelen
para sınıflandırması korunur; çekmeceden yeni SMS bağlantısı başlatılmaz.

### Sadece takip (2026-10-13; kart bağlantısı 2026-12-03)

`personal_tracking_entries` kişi, pozitif TL tutarı, işlem tarihi ve isteğe bağlı
açıklama saklar. Geri beklenmeyen ödemeler Kişiler ekranının `Sadece takip`
bölümünde eklenir/düzenlenir/silinir; kişi toplamları yalnız bilgi amaçlıdır.
Bu tablo `debts` değildir ve finans snapshot'ına girmez: borç/alacak toplamı,
beklenen gelir, net değer, nakit akışı, harcanabilir tutar ve bütçe hesapları
etkilenmez. Ledger/hesap/kart hareketi, tahsilat, vade veya SMS eşleştirmesi
oluşturmaz. Gerçek ödemenin zaten kayıtlı banka/kart hareketi kendi etkisini
korur; takip kaydı ikinci bir harcama değildir. Own-row RLS uygulanır;
JSON yedek, transaksiyonel/REST geri yükleme ve kullanıcı verisi sıfırlama
kapsamındadır. Eski yedekte tablo yoksa geri yükleme sonrası boş kalır.

İsteğe bağlı `linked_card_id`, kullanıcıya ait kredi kartına bağlanır. Bağlı
kayıtta gösterilen tutar tüm dönemlerdeki `status = paid` arşivlerin
`statement_debt_amount` toplamıdır; sonradan tamamen ödenen ekstreler de eklenir.
Açık/kısmi ekstreler sayılmaz; `total_debt_amount` ve ödeme satırları eklenmez.
`amount` elle girilen eski değeri korur (yeni bağlı kayıtta 0); bağlantı kaldırılırken
kullanıcı pozitif elle tutar girer. Ödenmiş ekstre yoksa toplam 0'dır; kaynak okuması
başarısızsa 0 gösterilmez. Ödeme sonrası arşiv CRUD cache'i de geçersizleştirilir.
Kartı silmeden önce takip bağlantısı kaldırılmalıdır. Kart FK'si ertelenmiştir;
reset/restore transaction'ında geçici silme sırası engellenmez. Yedekler bağlantıyı
korur; eski yedekler elle takip olarak yüklenir.

## Savings Goals

Giderin katı olarak belirlenen hedefte `averageMonthlyOutflow` son altı
tamamlanmış ayın nakit çıkışı olan aylarını esas alır (F03). Planım, Alsam mı?,
analiz ve raporlar, gerçekleşen ödemelerle aynı `buildRealizedMonthlyOutflow`
hesabına işlem geçmişini ve aynı dönemin kart harcamalarını birlikte verir.
Manuel planın kredi kartıyla ödendiği, plan kimliği ve ayı eşleşen, iptal
edilmemiş `payment_auto` satırıyla doğrulanır. Fatura karta yazıldığında
nakit azalmaz. Ekstre ödenince nakit çıkışı sayılır. İşlem geçmişi veya kart
harcamaları yüklenmemişse hedef doğrulanmış kabul edilmez.

Savings goals support:

- `TRY`
- `gram_altin`
- `ceyrek_altin`
- `composite`

Composite goal progress rule:

- progress is the average completion percentage of goal components
- if there are no components, progress is `0`

Non-composite goal progress rule:

- progress is `min(100, current_amount / target_amount * 100)` when target is positive

## Dashboard Planning Rules

Current dashboard (Şerit) behavior includes:

- the hero number is the "harcanabilir" figure (`buildSafeToSpend`: liquid cash
  + remaining salary (`spendableIncome`, excluding receivables) − remaining obligations − buffer − kasa reserve; the
  `reserved` input is mandatory, see `docs/DASHBOARD_ARCHITECTURE.md`)
- net worth equals assets minus card, loan, personal debt, and pending payment liabilities
- open receivables are shown separately as expected collection
- monthly cash projection and the month strip
- upcoming obligations within a lookahead window
- credit usage monitoring
- history grouping and filtering

The old dashboard panels for next-month load breakdown and salary trend
comparison were removed with the Şerit redesign; salary trend
(`getSalaryTrend`) now lives only on the Salary page.

This means any change in card, loan, debt, or payment semantics likely affects dashboard math.

## Reporting and projection windows

- Bugün ve Planım, `buildDashboardUpcomingItems` üzerinden aynı takvimi
  kullanır (F01, F05). Ayın ilk iş günü maaş satırı görünür ve o günün
  bakiyesinde varsayıldığı için ek nakit etkisi sıfırdır. Sonraki ayın maaşı
  kendi tarihinde bir kez eklenir. Planlı kart taksiti karta yansırken nakit
  etkisi sıfırdır. Hesaplanabilen son ödeme gününde tahmini çıkış olarak
  görünür. Gün sonu nakdi ve yedi günlük açık kontrolü bu etkileri kullanır.
  Örneklerin tarayıcı testi `tests/e2e/v2-finance-quality.spec.ts` içindedir.

- AI paylaşım raporu (`src/utils/financialReport.ts`) tam snapshot'ı kullanır:
  ekstre arşivi + kısmi ödemeler, taksitler, hedef kaynakları ve işlem geçmişi.
  Açılışta son okuma zamanı, likit bakiye, rezerv/tampon, harcanabilir tutar,
  kayıtlı yakın vadeler ve son dönem değişimi gösterilir. Eksik kart takvimi,
  ekstre/taksit verisi veya doğrulanmamış rezerv/tampon harcanabilir rakamı
  gizler. Vadesi geçmiş ödenebilir kayıtlar 7/30 günlük ileri vade toplamlarından
  ayrı gösterilir. Kalan aylık nakit çıkışı açık gecikmeleri içerir.
  Planlı kart taksiti nakit yüküne hesaplanan son ödeme gününde bir kez girer.
  Maaş ve beklenen alacak ayrı gösterilir. Maaş ilk iş gününden itibaren
  bakiyede varsayılır, tahsil edilmemiş alacak harcanabilir tutara girmez.
- Kart harcama karşılaştırması iki ayı aynı güne kadar alır. Net değer farkı,
  mevcut konumu 30/90 gün önceki kesim tarihine en yakın eski günlük kayıtla
  karşılaştırır ve kullanılan tarihi basar. Planlanan nakit akışı ve kaydedilen
  nakit ödemeler kendi bölümlerindedir. Aktif kredi ve hedefler anonimdir.
  İlerleme için hedef kaynağı ve çıpa doğrulanmalıdır. Paylaşım metni ve PDF,
  türleri ve izinli kategorileri kullanır; serbest açıklamalar paylaşılmaz.
- The shared finance snapshot loads 24 completed months plus the current month,
  so current-year and previous-year reports have a complete source window.
- Removed features (their utilities no longer exist; do not resurrect their
  rules): full-month cash calendar (`fullMonthCalendar.ts`), FIRE projection
  (`fire.ts`), quiet-day spending (`quietDays.ts`).

## Denetim sınırları (2026-09-15)

- Harcanabilir hesap negatif likit bakiyeyi korur; sıfıra kırpmak açığı gizler.
- Maaşın alınmış sayılması özet ve projeksiyonda gün bazlıdır: ayın ilk iş günü dahil maaş güncel bakiyenin içinde varsayılır ve beklenen gelire tekrar eklenmez. Bu tarihten önce bu ayın maaşı beklenir. Bu varsayım gerçek banka tahsilatını tespit etmez; maaş kaydı nakit hareketi değildir. Saat değişimi aynı gün farklı toplam üretmez.
- Hisse geçmişi gelecek tarih kabul etmez (UI + İstanbul günü kullanan DB trigger); geçmiş kayıtlardaki gelecekteki işlemler bugünkü pozisyona katılmaz. Eksik dönem fiyatı sıfır kazanç değildir: hesaplanamıyor gösterilir.
- Saniyesiz hesap SMS'leri iki parser tarafından tanınır. Aynı dakika içindeki ayrı transferleri birleştirmemek için kararlı kaynak eventId gerekir; yoksa 409. Tekrar gönderim ledger'a ikinci kez yazmaz. Kart takma adını yalnız service_role çağırabildiği, sahibi süzen RPC çözer.

15 Ekim 2026 canlı kontrol eki: `match_amount` ile kullanıcı tarafından
doğrulanan sabit abonelik fiyatına, eski ayların medyanıyla daha düşük/yüksek
tutar önerilmez (`utils/paymentEstimate.ts` ve regresyonu). Kart/ödeme/ledger
yazması değişmez; değişken fatura önerileri korunur.
