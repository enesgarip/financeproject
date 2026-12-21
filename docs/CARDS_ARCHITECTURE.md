# Cards Architecture Note

[İşlem takibi](ACTIVITY_TRACKING.md) ekstreye bağlı tek çekim ve taksitleri ayrı satırlarda gösterir. Borç, devir ve iade etkilerinin açıklaması [veri sağlığı rehberinde](DATA_HEALTH_ARCHITECTURE.md). Manuel kredi kartı harcamaları için sekmeye bağlı çevrimdışı sıranın giriş noktası `src/components/ExpenseOutbox.tsx` dosyasıdır.


## Kart kapsamı · 18 Aralık 2026

Kredi kartlarında **Kartlarım** başlangıç ekranıdır. **Toplu özet** (`view=summary`) tüm kartların dökümlerini, limitlerini, tahminlerini ve ödeme döngüsünü içerir. Kart listesi ile toplu özet aynı anda gösterilmez. Kart satırı tek giriş noktasıdır.

Tek kart ilk olarak ekstre, ödeme, toplam yük ve kullanılabilir limit ile açılır. Oranlar, tahminler, ayarlar ve kayıt geçmişi isteğe bağlıdır. Hareket, ekstre, taksit veya provizyon seçilince yalnız seçilen döküm gösterilir. Kategori analizine o kartın son hareketlerinden geçilir. Doğrudan panel bağlantıları korunur. Dökümü kapatmak kendi kapsamına, listeye dönmek önceki kart görünümüne götürür.


## Güncel görünüm · Aralık 2026

**Hesaplar** banka ve nakit toplamını ayrı etiketler. En az iki hesap
olduğunda **Transfer kaydet** mevcut kaynak seçimini açar. Kart borcu
sonrası bakiye gerektiğinde ayrı bir dökümde görülebilir. **Kredi kartları**
görünümünde ödenecek ekstre birincil tutardır. Dönem içi harcama, gelecek
taksitler ve provizyon kendi başlıklarıyla ilgili döküme gider. Açılan
döküm başlığı seçimin kapsamını belirtir. Banka ve kart işlemleri aynı
kaynak, ödeme ve borç geçişlerine dayanır.
4 Aralık: Hesap listesinde para giriş/çıkış ve hesaplar arası transfer aynı mevcut hareket formunu doğrudan açar. Transfer kaynağı seçimi akışında ek eylemler gösterilmez. Kart listesinde son ödeme tarihi ayrı bir satırdır; ödeme ayrıntısı düğmesi mevcut kart detayına gider. Borç hesapları ve ödeme seçim kuralları korunur.
[Kart borcu geçişleri](CARD_DEBT_TRANSITIONS.md)

## 3 Aralık ortak yüzeyler

Hesap/kart seçimi kompakt segmenttir.
Bakiye ve açık ekstre özeti yuvarlatılmış yüzeyde; dört kart dökümü ayrı,
doğrudan erişilen küçük alanlardadır. Liste banka/nakit ve kredi kartları için
tek sütun mobil, iki sütun geniş görünümde kutular kullanır. Favori sırası,
arama, kayıt ekleme ve mevcut seçim adresleri korunur. Liste kartının ana
tutarı önceki sözleşmeyle aynıdır: varsa kalan açık ekstre, yoksa dönem içi;
hesapta güncel bakiye. Toplam kart yükü ve provizyon ayrı etiketlenir.

Hesap detayında kimlik/bakiye ve üç işlem düğmesi aynı sakin başlık yüzeyinde;
hareketler ve isteğe bağlı hesap bilgileri aşağıdadır. Kart detayında açık
ekstre/vade/ödeme ve toplam yük/limit ayrı alanlardır; geniş ekranda yan yana
gelir. Yükleme/hata, tek/çoklu ekstre seçimi, kısmi ödeme, ortak limit,
gizlilik korunur. Son hareketler istek üzerine açılır.

Hesap ayrıntısından ve kart hareketlerinden "Bu ayın kategori harcamalarını gör" bağlantısı cari
takvim ayı ve bilinen kaynak kimliğiyle Analiz'i açar:
`?spendingMonth=YYYY-MM&spendingCard=<id>#kategori-analizi`.
Kategori toplamı mevcut `buildCategorySpending` hesabıdır; dönem içi borç
takvim ayı harcaması diye yeniden etiketlenmez. Bilinmeyen kaynak kimliği
tüm kartlara düşer. Yeni sorgu, finans hesabı, servis veya şema değişikliği yoktur.
Kabul: `tests/e2e/accounts-design.spec.ts`, `tests/e2e/accounts-flow.spec.ts`,
`src/pages/AnalysisPage.categories.test.tsx` ve yakın mevcut kart testleri.

Eski `panel=donem` bağlantısı son hareketleri açmaya devam eder.
Banka hesabı seçimi dönem paneli açmaz. Ayrıntıdaki hesap hareketleri doğrudan
görünür; IBAN/notlar ayrı Hesap bilgileri bölümündedir. Aynı ledger okuması,
arama, sayfalama, bakiye önizlemesi ve işlem callback'leri kullanılır.

Önceki düzen (2 Aralık): Kompakt hesap/kart seçimi ve günlük dört borç dökümü önce gelir.
Limit özeti, ortak limitler, plan/tahmin ve ödeme döngüsü kart listesinin
ardındadır. Normal işlem takibi liste sonunda, `tracking=1` doğrudan girişinde
başta ve açıktır. Provizyonda mevcut taksit görünür; değiştirme kontrolleri
açılır bölümdedir. Kesinleştirme/iptal ve kesilmiş dönem korumaları aynıdır.
Para/borç hesapları ve mevcut yazma callback'leri değişmez. Güncel görsel
kabul: `docs/UX_USAGE_REVIEW_2026-12-02.md`.

28 Kasım: Hesaplar'da ertelenen **İşlem takibi, iadeler ve haftalık kontrol**
bölümü; `?tracking=1&story=<expense_id>` hareket hikâyesini açar. Son kart
hareketlerinden doğrudan bağlantı vardır. Aynı snapshot/cache ve mevcut
finansal kaynaklar kullanılır. Sözleşme: `docs/ACTIVITY_TRACKING.md`.

## 23 Kasım 2026 — Limit ve görev akışı

Kart listesinde ödenecek ekstre ana tutardır. Altındaki görünür limit özeti
`buildCreditLimitGroups` verisinden toplam limit, kullanılan limit, kullanılabilir
limit ve toplam kullanım oranı gösterir. Kullanılan limit `debt_amount` toplamıdır;
ekstre/dönem/provizyon/gelecek taksit yeniden eklenmez. Ortak limit grup başına
en yüksek limit olarak bir kez sayılır. Kullanılabilir limit grup kalanlarının
toplamıdır; bir grubun aşımı diğerinin kalanından düşülmez. Oran kart yüzdelerinin
ortalaması değildir; toplam kullanım/toplam limittir. Tanımsız limitte oran `—`,
kısmi limit kapsamı açıklanır. Aşım grup bazında ayrıca görünür. Tutarlar, kullanım
oranları ve çubuk gizlilik tercihini izler; değerler uygulama kayıtlarından türetilir.

Özetin kendisi kart/ortak limit dökümünü açar; tekil kartlar da bu dökümdedir.
Grup kartından detaya gidilir, dönüşte mevcut liste konumu korunur. Borç
kırılımındaki dört döküm düğmesi artık kapalı bir katmanda değildir. Üç aylık
tahmin ayrı `Plan ve tahmin · tüm kartlar` ayrıntısının ilk açılışında yüklenir.

Kart detayında kimlikten sonra açık ekstre, vade ve ödeme eylemi; ardından toplam
kart yükü ve limit gelir. Kısmi ödemeler düşüldükten sonra tek kalan açık ekstre
mevcut ödeme formunu doğrudan açar. Birden çok kalan ekstrede mevcut dökümden
dönem seçilir. Kalanı bitmiş açık arşivler seçime dahil edilmez. Ekstre/kısmi ödeme
okuma hatası ödeme açmaz. `Plan ve tahmin`, `Kart ayarları` ve `Kayıt geçmişi`
ayrı lazy bölümlerdir; alışveriş geçmişi ilgili dönem dökümündedir.

Hesap/nakit listesinde banka/nakit kırılımı görünürdür. Detayda Para geldi,
Para gitti ve Hesaplarım arasında aktar düğmeleri aynı para hareketi formunu
doğru modda açar. İkinci hesap yoksa transfer düğmesi pasiftir. Form yalnız
uygulamaya kayıt yaptığını anlatır; giriş/çıkış sonrası bakiye, transferde
kaynak → hedef ve iki bakiye önizlenir. Mevcut servis, makbuz, RPC ve ledger
kuralları korunur; yeni veri sorgusu veya migration yoktur.

Kabul: `src/pages/CardsPage.summary.test.tsx`, `src/pages/CardsPage.list.test.tsx`,
`src/components/finance/AllCardStatementProjectionPanel.test.tsx`, `tests/e2e/accounts-flow.spec.ts`.
Tarayıcı testleri tüm dış istekleri sentetik yanıtlar; gerçek banka işlemi yapmaz.

7 Kasım dövizli SMS: `components/finance/ForeignCardSmsPanel.tsx` liste
başlığında kesin TL bekleyen döviz kayıtlarını gösterir; manuel harcama ve
transfer görevinde yinelenmez. `app/useForeignCardSms.ts` Özet ile cache
paylaşır, veri erişimi `data/repositories/foreignCardSmsRepo.ts`'dedir.
Kesin TL tek transaction'da mevcut provizyon yazıcısına geçer; bankanın döviz
tutarı TL alanına doldurulmaz. Kaynak: `docs/FOREIGN_CARD_SMS.md`.

3 Kasım senaryo düzeltmeleri: hesap geçmişi 8'li sayfalarda en eski kayda kadar
erişilebilir; sayfa değişimi listeyi görünür kılıp odağı taşır. Kart ve hesap
hareket notları tüm türlerde satıra sarılır ve gizlilikte maskelenir. Tam geçmiş
toplamları sayfa seçiminden bağımsızdır. Snapshot RPC ile eski REST fallback
bütün açık ekstreleri + son 120 ödenmiş arşivi yükler; açık arşiv/kısmi ödeme
kanıtı/taksit okumaları REST satır sınırını sayfalama ile aşar. Projeksiyon
taksitleri gerçek kesim/vadede bir kez sayar; talimatın başlangıç/bitiş/durumunu
gözetir. Kaynak ve regresyon kaydı: `docs/SCENARIO_FIXES_2026-11-03.md`.

26 Ekim kart geçmişi eki: `CardLedgerPanel.tsx` borçlanma/ödeme/net tutarlarını
ayrı alanlarda, hareketleri 10'ar kayıtlık sayfalarda sunar. Açıklama kırpılmaz;
mobilde tutar alt satıra iner. Tüm geçmişin toplamı sayfa seçiminden bağımsızdır. En eski/En yeni ilk ve son sayfaya götürür; kullanıcı sayfa değiştirdiğinde liste başı sabit başlık payıyla animasyonsuz görünür konuma gelir ve klavye odağını alır.
`financePanelsRepo.ts` kart/hesap tam geçmişini ve tarih aralığı karşılaştırmasını
500 satırlık PK keyset sayfalarıyla tamamlar; PostgREST 1000 sınırı toplam/fark
hesabını kesemez. Son üç hareket gibi açık limitli özet tek istek olarak kalır.
Herhangi bir sayfa/anahtar hatası kısmi başarı döndürmez; panel fark/düzeltme
sunmak yerine hata gösterir. Veri revizyonu ve geciken yanıt korumaları sürer.
Ayrı istekler tek DB snapshot'ı değildir; eşzamanlı eklemeler yeni revizyonda
tekrar okunur, sabit PK imleci offset kaymalarını önler. Finans formülleri,
borç alanları ve yazma/ters kayıt RPC'leri değişmez. Regresyonlar:
`src/data/repositories/financePanelsRepo.test.ts`,
`src/components/finance/LedgerPanels.test.tsx`, `tests/e2e/simplification.spec.ts`.


26 Ekim: `task=transfer` kaynak banka/nakit hesabı seçtirir, mevcut para
hareketi formunu transfer modunda açar. Seçim URL'den tüketilir; form açmak
yeni kayıt üretmez. Satır erişilebilir adı transfer görevini belirtir.
`cycle=1` kart ödeme döngüsünü açar; `CardsPaymentCycle` ilk açılışta ortak
snapshot, mevcut tampon ve rezerv hook'unu kullanır. Özet'teki tam döngü
buraya taşındı; formüller/yazma yolları aynı. “Son hareketler ve dönem özeti”
menü adı dönem toplamıyla son 20 geçmiş hareketin farklı kapsamını açıklar;
eski `panel=donem` bağlantısı korunur.


Last reviewed: 2026-11-23

Borç kırılımındaki dört toplamın açık durumu `panel` URL seçimine bağlıdır:
safir zemin/üst çizgi, aşağı dönen ok ve “Döküm açık · Kapat” metni birlikte
gösterilir; kapalı toplam “Dökümü aç” der. Aynı toplama tekrar dokunmak kapatır.
`useCardSectionNavigation` kullanıcı döküm açıp/değiştirdiğinde DOM kurulduktan
sonra `kart-bilgi-dokumu` başına kaydırır; sabit başlık için scroll-margin vardır.
Hareketi azalt tercihinde kaydırma anlıktır. İlk URL yüklemesi, kapatma, manuel
harcama açma ve veri yenilemesi bu kaydırmayı tetiklemez. Özet geri bildirimi ve
navigasyon regresyonları `CardsPage.summary.test.tsx`, `CardsPage.navigation.test.tsx`.

Kredi kartları özetindeki “Plan ve tahmin · tüm kartlar” ayrıntısında
“Önümüzdeki 3 ay · tüm kartlar” bulunur; içinde ikinci bir açılır
katman yoktur. `AllCardStatementProjectionPanel.tsx` tahminin ilk açılışında ortak finance
snapshot'ını okur; kart, taksit, harcama ve talimat aynı veri kümesindendir.
`statementProjection.ts` / `projectAllCardStatements` mevcut kart tahminlerini
sıra numarasıyla değil gerçek kesim ayıyla birleştirir; en yakın kesimin
ayından itibaren üç ay gösterilir. Son ödeme ayı farklı olabilir. Dönem içi,
taksit ve abonelik/talimat kırılımı ve toplam gizlilik maskesine uyar.
Eksik kesim/vade bilgili kartlar adlarıyla dışlanır, kısmi toplam uyarılır;
hiç hesaplanabilir kart yoksa sıfır toplam verilmez. Snapshot hatası veya
erişilemeyen taksit tablosu toplamı gizler ve tekrar deneme sunar.
Kesilmiş ekstre, serbest harcama, provizyon ve faiz dahil değildir.
Mevcut kart tahmini formülleri ve tüm yazma/ledger akışları korunur.

Ekstre aktarımının başarı adımı `SubscriptionDiscoveryPanel.tsx` içindeki
`StatementSubscriptionDiscovery` ile son altı aylık abonelik adaylarını açar.
`cardsRepo.fetchSubscriptionExpenses` tüm sayfaları okur; plan sorgusu paralel
başlar. İkincil yükleme/hata/yeniden deneme ekstre sonucundan ayrıdır.
Analiz aynı aday bileşenini kullanır. Kayıt öncesi plan yeniden kontrol edilir;
aylık tekrar kullanıcı onayıyla mevcut `saveCrudRow('payments')` yoluna gider.
Şema/RPC/borç/ledger sözleşmesi değişmez; `docs/FINANCE_RULES.md` keşif bölümüne bak.

Çalışma zamanı performansı: `CardsPage.hooks.ts` detay sorgularını kullanıcıya
özel TanStack cache'te tutar (30 sn tazelik / 30 dk bellekte tutma). Hesaplarda
yalnız zamanı gelen ekstre kesim adayı varsa arşiv kontrolü açılır; kredi
özetinde ekstre + kısmi ödeme/taksit, provizyon dökümünde provizyon ve seçili
kart ayrıntısında karşılaştırma yüklenir. CrudPage kart listesi aynı query'yi
paylaşır. Para hareketleri ve gerçek bakım değişikliği kart detay cache'ini
geçersiz kılar; kapalı sorgu sonraki açılışta tazelenir. Ekstre/ödemeler tek
query sonucudur; hata boş veri sayılmaz. İkincil düzenleme/niyet/ortak limit,
kart kayıt geçmişi ve banka details çocukları ilk açılışta kurulur, sonra form taslağı korunur.
Kaynak/ölçüm/regresyon: `docs/APP_PERFORMANCE.md`.

Dil sözlüğü eki: ödeme eylemi ve ortak form gerçek bankacılık yerine kayıt
işlemini adlandırır. “Ödemenin yapıldığı hesap” ve kayıt sonrası bakiye/borç/
limit önizlemesi aynı veriyi kullanır; finansal kaynak ve RPC değişmedi.

İkon/metin eki: banka karşılaştırmasında “Karşılaştırmayı kaydet” yalnız
sonucu kaydeder; ayrı “Farkı düzelt” eylemi aynen korunur. Borç dağılımı
teknik “kova” adıyla sunulmaz. Harcama kart kıyaslarında adlar sarılır;
tanımsız vade günü açıkça söylenir. Ekstre özeti, dönem içi ve gelecek
taksitleri içermediğini açıklar. PWA Harcama ekle kısayolu `panel=manuel`
görev rotasını kullanır. Borç/ödeme hesapları ve kayıt kaynakları değişmedi.

16 Ekim 2026: kart ayrıntısı nötr safir yüzey + küçük banka logosuyla çizilir;
menü taşmaya açık kalır. Açık ekstre, vade ve ödeme eylemi dönem-limit-taksit
dökümünden önce; dönem dökümü varsayılan kapalıdır. Kart listesinde açık ekstre
varsa kalan tutar/vade öne, yoksa etiketli dönem içi tutar gösterilir.
Hesap/kart kırılımları kapalı ayrıntıda, ortak limit yönetimi liste sonundadır.
`panel=manuel` toplam/listeleri göstermeyen doğrudan harcama görevidir;
hesap/tutar/açıklama/Kaydet önde, fiş/pano/tekrar ve kart kıyası yardımcıdır.
Ödeme, harcama ve ledger kuralları aynı kalır.

This note maps `/kartlar` (`CardsPage`) after the page split. Start with
`CLAUDE.md`, `docs/AI_CONTEXT_INDEX.md`, and `docs/CARD_DEBT_TRANSITIONS.md`
before changing card debt, statement, provision, installment, or account
movement behavior.

## Responsibility

`src/pages/CardsPage.tsx` is route orchestration. It should compose the card
sections, connect shared drawers/modals, and coordinate reloads after actions.

It should not become the owner of new debt math, statement cycle rules, ledger
projection, or Supabase access. Keep those in existing utilities,
repositories, services, or focused `CardsPage.*` modules.

## Module Map

- `CardsPage.tsx`: route composition, drawer/modal wiring, section rendering
- `CardsPage.hooks.ts`: section URL state, page data loading, provision and
  statement action state, account movement modal state
- `CardsPage.sections.tsx`: section navigation and due-statement automation
- `CardsPage.overview.tsx`: account hub and credit-card overview panels
- `CardsPage.summary.tsx`: two-section summary, simple record rows and complete scheduled-installment purchase breakdown
- `CardsPage.control.tsx`: preserved legacy control center (not rendered by the main page); combines statement/current/
  provision/scheduled-installment buckets with the latest real-bank debt
  reconciliation and exposes import actions; its status links to the canonical
  reconciliation form in Data Health
- `components/finance/LiveReconciliationPanel.tsx`: rendered only in Data Health
  so manual real-bank balance/debt entry has one canonical surface. It accepts
  the bank's total remaining card burden including future installments and uses
  the total-only bank snapshot RPC; payment/account debit remains a separate
  explicit action
- `CardsPage.expense.tsx`: quick expense and installment expense entry
  surface; loads editable repeat suggestions for recent cash expenses and
  routes paid-count installment imports to `record_card_installment_carryover`
- `CardsPage.statements.tsx`: open statement and provision presentation panels;
  the provision panel can be filtered by card, and its visible total plus bulk
  post action follow the selected card. A provision on/before an open
  statement's cut date is locked as “Ekstre içe aktarma bekleniyor”; bulk post
  skips locked rows and the row links directly to statement import.
- `CardsPage.list.tsx`: account/card list item presentation, row action menus,
  bank IBAN/copy affordance, masked card number, recent bank movements, and
  ledger/detail panels
- `components/finance/AccountLedgerPanel.tsx` and `CardLedgerPanel.tsx`: refresh
  events when id, `updated_at`, or balance/debt changes, including movements made
  while account/cash-wallet/card details remain open. Only events loaded for the
  current revision can produce a drift warning or recompute action; pending reads
  show loading and failed reads show an error. Superseded responses are ignored.
  Panel corrections suppress transient drift while ledger and parent rows reload.
  Genuine drift remains actionable. Regression: `components/finance/LedgerPanels.test.tsx`.
- `CardsPage.list.tsx` recent account transactions share user-scoped cache with
  id/updated_at/balance in the key. A pending revision never anchors old events
  to a new balance; read failures expose retry rather than an empty history.
  Finance invalidation also refreshes card expense pace and related CRUD lists
  across pages. Contract and audit: `docs/APP_PERFORMANCE.md`,
  `docs/RENDER_DATA_FRESHNESS_2026-10-24.md`.
- `CardsPage.installment.tsx`: legacy installment migration fallback/reference;
  the primary user flow is now the unified installment form in
  `CardsPage.expense.tsx`
- `CardsPage.crud.tsx`: CRUD form mapping, grouping, row actions, list metadata
- `CardsPage.helpers.ts`: card-specific pure helpers and date/month utilities
- `CardsPage.movementModal.tsx`: account movement modal presentation
- `components/finance/StatementImportModal.tsx`: statement PDF reconciliation/import flow
- `components/finance/CurrentMovementImportModal.tsx`: DenizBank current movement
  PDF reconciliation review/import flow

Keep new UI in the closest focused module. Add a new module only when an
existing module would start mixing unrelated responsibilities.

Both PDF import modals are loaded through `src/lib/lazyWithReload.ts` only when
their selected-card state is open. Keep these tools out of the initial
`CardsPage` chunk; use the same designed loading overlay when changing their
lazy boundary.

## Visual Hierarchy

- Ana sayfada **Hesaplar ve nakit** ilk sırada ve parametresiz girişte varsayılandır;
  **Kredi kartları** ikinci seçimdir. Kredi kartları bölümündeki **Ortak limit grupları**
  dökümü isimli grupların limit/borç/kalanını ve bağlı kart ayrıntısı bağlantılarını gösterir.
  Grup ataması kart düzenleme formundaki `limit_group_name` alanından yapılır.
  Eski `section=ozet/islemler/ekstreler` bağlantıları çalışır; ayrı menü oluşturmaz.
- Kart özetinde ödenecek ekstre öndedir; limit özeti ve dört borç dökümü görünürdür.
  Provizyon ayrı kovadır; ödenecek ekstre kısmi ödemeler düşülmüş kalandır.
  İlgili toplama dokunmak aynı yüzeyde dökümü açar. Kategori düzenleme yalnız
  dönem hareketleri dökümünde kapalı bir yardımcı bölümdür; ana özet ve kart
  kısayollarında tekrarlanmaz. Seçili kart/tüm kartlar kapsamındaki kesinleşmiş
  “Diğer” harcamaları yüklenirken veya düzenlenecek satıcı yokken düğme pasiftir;
  boş durumda açıklama görünür. Sorgu hatası boş veri sayılmaz; bölüm açılıp
  tekrar denenebilir. Harcama düzenleme/iptali ve kategori kaydından sonra
  durum yenilenir. Eski `panel=kategoriler` bağlantısı çalışır.
  Manuel harcama/taksit formu yalnız hızlı işlem
  menüsündeki (+ / masaüstü İşlem) “Harcama ekle” ile açılır; liste/kart
  ayrıntısında ek manuel kayıt tetikleyicisi veya menüde “Taksit ekle” yoktur.
- Hesap özeti banka + nakit cüzdanı toplamını, ayrı banka/nakit tutarlarını ve
  tüm kart yükü sonrası farkı gösterir. Döviz nakit varlıkları bu hesap listesine
  dahil değildir; dashboard likit toplamı daha geniş kaynaktır.
- Liste satırları hafiftir: kartta açık ekstre kalanı/vade, açık ekstre yoksa dönem içi tutar; hesapta bakiye. Favoriler
  mevcut kararlı sırayla önce gelir. Kalp, düzenleme/silme, içe aktarma ve
  finansal eylemler ilgili kaydın ayrıntısındadır.
- `?section=kartlar&card=<id>` veya `?section=hesaplar&card=<id>` ayrı ayrıntı
  görünümüdür. Yalnız seçilen kayıt çizilir; tarayıcı geri/Listeye dön önceki
  bölümü, liste aramasını ve kaydırma konumunu korur. Doğrudan açılan ayrıntı
  bağlantısı aynı bölümün listesine döner. Bilinmeyen id hata/geri yolu gösterir.
- Kart ayrıntısında açık ekstre/vade/ödeme önce, toplam yük ve limit sonra gelir;
  dönem kırılımı, plan/tahmin, ayarlar ve kayıt geçmişi ayrı kapalı bölümlerdir.
  Dönem hareketleri, gelecek taksitler, ekstre ve provizyon dökümleri seçilen
  kartla sınırlıdır. Hesap ayrıntısında kimlik, IBAN, hareketler, para giriş/çıkış
  ve transfer mevcut hesap/ledger akışını kullanır.
  Hesap ayrıntısı nötr Şerit zeminini, küçük banka kimliğini ve çizgi ayrımlarını
  kullanır; dekoratif gradyan/renkli çerçeve çizilmez. Uzun ad/not/IBAN katlanır;
  hareketin tutarı ve işlem sonrası bakiye ayrı satırlardadır. Tam ledger
  gösterilirken ayrıca son 3 hareket tekrarlanmaz. Hesap/nakit listesindeki
  tutar dar ekranda ismin altında, ≥460px'te sağında durur.
- Taksit dökümü tüm `scheduled` satırları alışveriş parent'ına göre gruplar;
  `posted` veya `paid` satırlar gelecek toplamına katılmaz. Bağlantısız eski
  satırlar yanlış alışveriş birleştirmemek için ayrı kalır. Son 50 parent'ın
  düzenleme paneli ikincil, kapalı bir bölümdür; toplam bu limite bağlı değildir.
- Taksitler immutable id ile 500'lük sayfalarda okunur, sonra vadeye göre sıralanır.
  Ekstre okuması tüm açıkları + son 24 ödenmiş arşivi getirir; geçmiş sınırı açık
  borcu gizlemez. Hatalı/yüklenmemiş toplam 0 gösterilmez; tekrar deneme yolu vardır.
  Kısmi ödeme sorgusu hatasında ekstre tutarı doğrulanmış sayılmaz, ödeme açılmaz.
- Gizlilik maskesi tüm tutarlara uygulanır. Sayfa başlığı kabuktadır; `CrudPage`
  arama/ekleme araçları yalnız listede görünür. İki PDF modalı lazy yüklenir.

## Data And Side Effects

Card page table CRUD still flows through `CrudPage`, but finance-specific
actions should use the repository/service layer:

- card/provision/statement reads and provision actions:
  `src/data/repositories/cardsRepo.ts`
- quick-expense repeat suggestions read the latest posted expenses through
  `fetchRecentCardExpenses`; `src/utils/expenseRepeat.ts` excludes installment
  and provision flows, deduplicates descriptions, and keeps suggestion
  selection as pure presentation logic until the user submits the form
- current movement reconciliation parses PDFs in
  `src/utils/denizBankMovementParser.ts`, matches ordinary expenses and
  installment rows via `fetchCardExpenseMatchRows` /
  `fetchCardInstallmentMatchRows`, shows collapsed bank/app pairs in the review
  UI, and writes spending through `add_card_expense` or
  `record_card_installment_carryover`
- statement/current movement imports also load planned-payment match rows via
  `fetchCardPaymentMatchRows`; when a bank row matches a still-open planned
  payment, the import calls `pay_payment_from_card_import` so the card expense
  and payment recurrence/status update happen in one RPC instead of double
  counting the bill as both card spending and a pending obligation
- DenizBank statement rows ending with `+ TL` are credits/refunds. Statement
  import shows them as selectable "alacak/iade" rows and applies them through
  `post_card_debt_correction` so the card debt is reduced with an audited
  reverse entry instead of importing the row as spending.
- Statement import treats the validated PDF as the authoritative snapshot through
  its statement date. `replace_card_statement_import` rebuilds that open scope,
  cuts/reconciles it, and rolls back as one transaction on any row/date failure;
  paid/current-settled history and later movements remain untouched. A PDF `3/6`
  row creates only the current `3/6` plus future `4/6..6/6` open plan — synthetic
  paid history is never recreated. Since K1
  (`supabase/migrations/20260810130000_statement_import_reuse_plan.sql`) the
  carryover path **does reuse a preserved installment parent on the server**:
  when the action carries no parent id, the RPC looks for exactly one same-card
  parent with the same installment count, identical description, and paid/settled
  history, and rebuilds the open plan under it instead of opening a new parent
  every month; any ambiguity falls back to creating a new parent. Amount
  tolerance is intentionally not a match criterion. Current-movement import
  stays non-destructive because that PDF has no independent debt total. The
  lower-level `reset_card_import_data` remains a guarded maintenance RPC.
- Both importers use `src/utils/importedInstallmentPlan.ts` to preserve the
  original bank transaction date, derive the exact current installment date,
  and retain numbering such as 5/12 instead of rebuilding it as 1/8.
- Current-movement PDFs do not provide an independent real-bank total debt.
  Rebuilding from such a PDF must therefore not write a synthetic zero-drift
  `account_reconciliations` row. The card control center can say "Bankayla
  mutabık" only after a real bank amount was captured.
- account deposit, withdrawal, and account-to-account transfer:
  `src/services/accountMovements.ts`
- card/account ledger recomputation actions:
  `src/services/cardLedgerActions.ts` and `src/services/accountLedgerActions.ts`
- account-backed payments:
  `src/hooks/useFinancePaymentDrawer.ts` and
  `src/components/finance/FinancePaymentDrawer.tsx`
- balance privacy:
  `src/hooks/useBalancePrivacy.tsx`; pass its formatter down instead of adding
  page-local masking logic

Do not import `src/lib/supabase` from page, component, hook, or utility code.
If a new query is needed, add it to the repository or service layer.

For old installment plans that started before the app, do not expose a second
top-level migration panel by default. The quick installment form has a
"paid installments so far" field: zero uses `add_card_expense`; a positive
value uses `record_card_installment_carryover`, records the number on the parent
note, creates only current/future open rows, and adds only the remaining debt.

## Card Debt Boundaries

Before changing any of these fields, read `docs/CARD_DEBT_TRANSITIONS.md`:

- `debt_amount`
- `statement_debt_amount`
- `current_period_spending`
- `provision_amount`
- `card_installments`
- `card_statement_archives`
- `card_current_settlements`

Frontend helpers may display or validate these values, but durable balance
changes should be append-only ledger/RPC actions. Data fixes should prefer
reverse entries or recomputation paths over mutating historical events.

## Shared Payment Flow

Statement payment uses the shared finance payment drawer by building a
`FinanceObligation` for the statement and submitting through the shared action
path. Keep new account-backed card payments on this path unless the RPC contract
is materially different.

Manual card debt payment follows the same pattern: the "Borç öde" button on a
credit-card row (`CardsPage.openDebtPayment`) builds a `pay_card_debt`
obligation with an editable amount defaulting to `cardPayableDebt(card)`, so
debt can be paid from a bank account before the statement is cut. The RPC caps
the amount at statement + current-period debt and reduces statement debt first.
The button is disabled while the card has an open statement archive; that case
belongs to the statement payment flow, because `pay_card_debt` does not close
archive rows.

If there is no statement debt and the user pays the exact full current-period
amount, `pay_card_debt` records a `card_current_settlements` row and allocates
the payment to posted, unstatemented movements. Due installment rows become
paid, future scheduled installments remain scheduled, and allocated movements
are excluded from subsequent statement cuts. Settled historical rows are
guarded against update/delete.

For legacy aggregate payments that predate row allocation, a later full-current
payment may first create a source-less `historical_repair` settlement. This is
allowed only when the unallocated excess exactly equals all posted movements
before the active statement-cycle start. The repair creates no second account
debit or card-total change; an ambiguous set still blocks and rolls back payment.

The shared payment modal may provide amount shortcuts, but the RPC remains the
authority. For card debt payment the shortcuts are presentation-only
("estimated minimum" and "full amount") and still submit through the same
editable amount field.

When a card action changes balances or statement/installment state, refresh:

- the card CRUD rows
- statement archives
- provisions
- card installments
- the finance snapshot cache

## Verification

For card page changes, usually run:

```bash
npm exec -- vitest run src/pages/CardsPage.helpers.test.ts src/utils/financeSummary.test.ts src/utils/cardStatement.test.ts
npm run lint
npm run test:unit
npm run build
```

For RPC, RLS, or migration changes, also run the local Supabase checks from
`docs/MIGRATION_COMPATIBILITY_CHECKLIST.md` when available.

## 2026-09-07 — Hesap ve kart ayrımı
İki büyük seçim alanı banka hesaplarını kredi kartlarından ayırır. `section=kartlar` yalnız kredi kartlarını, `section=hesaplar` yalnız banka hesaplarını listeler. Banka bölümü current_balance toplamını, kredi kartları debt_amount toplamını gösterir. Varsayılan Özet ve eski bağlantılar korunur. CrudPage listFilter yalnız sunumu filtreler; helpers.rows tam kaldığından ödeme hesapları, transfer hedefleri ve ortak limit hesabı daralmaz. Yeni banka hesabı formu banka türüyle başlar. Açık ekstrede kart satırı Ekstreler bölümüne görünür ödeme bağlantısı verir.

## 2026-09-18 — Nakit cüzdanı

`section=hesaplar` artık banka hesaplarıyla birlikte fiziksel nakit cüzdanlarını
gösterir. Şema ayrımı `cards.account_kind` (`bank | cash`) üzerindedir;
`card_type='banka_karti'` kalır ki ödeme, transfer, `current_balance` ve
`account_ledger` yolları çoğaltılmadan aynı invariant'ları kullansın. Nakit
cüzdanında banka adı sunucuda `Nakit` olarak normalize edilir; IBAN ve hesap
numarası tutulmaz. Ödeme seçicisindeki “Takip dışı (bakiye değişmez)” bundan
farklıdır ve izlenen bakiyeye dokunmaz.

Ekleme/düzenleme formu bu iç şema ayrımını kullanıcıya iki seçim olarak
göstermez. Tek “Tür” alanı Kredi kartı / Banka hesabı / Nakit seçeneklerini
sunar; Nakit seçimi içeride `card_type='banka_karti'` + `account_kind='cash'`
olarak eşlenir. Banka→nakit aktarımı “Nakit çek”, nakit→banka aktarımı
“Bankaya yatır” diye adlandırılır; ikisi de gelir/gider değil, aynı atomik
`transfer_between_accounts` işlemidir.

2026-09-07 üretim öncesi takip: Hızlı menü Harcama ekle ile başlar; form kaynağı Hesap / kredi kartı olarak adlandırılır. Banka hesabı menüsü taşmaya açıktır; dekoratif üst çizgi köşelerin içine alınır.
