# Dashboard Architecture Note

Bugün ekranının zili `src/v2/Workspace.tsx` içindeki bildirim görünümünü açar. `src/v2/ControlCenter.tsx` açık incelemeleri filtreler. Geliştirme sekmesi ilk seçimde yüklenir. Klasik Özet görünümü ayrı kalır.


[Denge V2](DENGE_V2.md) aynı hesapları ayrı bir gezinme yapısı ve beş ana bölümde sunar.

`MonthFocus` aynı veriyi Tümü, Faturalar, Nakit akışı ve Geçmiş görünümlerinde sunar. `odak` arama parametresi tarayıcı geçmişinde kalır. Bölüm bağlantıları önceliklidir. Kapsam ve hata uyarıları her görünümde kalır.

## Güncel görünüm · Aralık 2026

Kapsam ve inceleme bildirimleri aylık harcama ve faturaların önünde
görünür. İçerik 800 px genişliğe ulaştığında harcama ve fatura yan yana,
dar görünümde üst üste gelir. **Aylık harcamalarım** en büyük tutarı,
kategori dağılımını ve klavyeyle açılan hareket ayrıntılarını taşır. Dar
görünümde ilk bloktan aylık faturalara geçilir. Gizlilik dağılım şeridini,
oranları ve tutarları kapsar.

Fatura ve aboneliklerin dönemi cari aydır. Bekleyen tutar ile kaydedilmiş
ödeme ve banka eşleşmesi ayrı gösterilir. Alt bölümde **Ay sonuna kalan**,
nakit ve 30 günlük vadeler yer alır. Genişlik değişse de vade penceresi
aynı kalır. Harcanabilir tutarın hesabı, tam takvim ve ödeme kaydı kendi
bağlantısından açılır. Hatırlatıcılar ve geçmiş önce kapalıdır, ilk açılıştan
sonra sekme içindeki durumu korunur.
[Ortak ekran düzeni](UI_ARCHITECTURE.md)

## 3 Aralık aylık harcama odağı

Kullanıcının açık tercihi aylık harcama,
kategori dağılımı ve fatura takibidir. Kapsam/risk uyarılarından sonra
`MonthlySpendingPanel` ve `MonthlyBillsPanel` gelir. Eski nakit/harcanabilir
gövde ayrı, ikincil yüzeydedir; `HeroNumber` kompakt ölçekte kullanılır.
Renk paleti korunur; Özet'te yuvarlatılmış yüzeyler kartsız Şerit kuralının
yerini alır. Diğer sayfalarda bu kural değişikliği otomatik uygulanmaz.

Aylık harcama `useCategorySpendingHistory` üzerinden Analiz ile aynı tam,
sayfalı geçmişi ve `buildCategorySpending(mode=calendar, cardId=all)` hesabını
kullanır. Varsayılan cari takvim ayıdır; önceki kayıtlı ay seçilebilir.
En büyük beş kategori açılır satırlardır; diğer kategoriler isteğe bağlıdır.
Her satır ilk beş işlemi gösterir; tüm işlemler için aynı ayın Analiz'ine
`?spendingMonth=YYYY-MM#kategori-analizi` ile geçilir. Analiz'in normal
girişindeki ekstre varsayılanı değişmez. Hatalı parametre kullanılmaz.
Yükleme, sorgu hatası ve eski snapshot sıfır harcama gibi sunulmaz.
Gizlilik toplamı, yüzdeleri, oran çubuklarını ve açıklamadaki tutarı da kapsar.

Fatura panelinin ayı daima açıkça etiketlenen cari aydır; harcama ayı seçimi
bu paneli geçmiş ayın kesin ödeme dökümü haline getirmez. `dashboardBills.ts`
yalnız Fatura/Dijital üyelik planlarını mevcut occurrence/history/matcher
kurallarıyla projekte eder. Manuel ödemede geçmiş kaydı veya cari ayın tek
seferlik ödendi satırı; kart talimatında eşleşmenin vade ayı kanıttır.
Geri alınmış/iptal eşleşme ödendi sayılmaz. Gerçekleşmiş tutarı bilinmeyen
satırda bugünkü plan tutarı geçmiş ödeme tutarı gibi yazılmaz. Bekleyen
tutar/tahmin ve henüz bilinmeyen tutar ayrıdır. Bu toplam harcamaya eklenmez.
Mevcut ödeme drawer'ı kullanılır; aylık kredi kartı talimatına ikinci manuel
ödeme sunulmaz. Mobilde faturaya ilk bloktan doğrudan bölüm bağlantısı vardır.

Kabul: `tests/e2e/monthly-overview.spec.ts`, `MonthlySpendingPanel.test.tsx`,
`MonthlyBillsPanel.test.tsx`, `dashboardBills.test.ts` ve
`AnalysisPage.categories.test.tsx`. Bu paket şema/RPC/ledger değiştirmez.

3 Aralık: Masaüstü vade tablosu ana rakam ve bakiye/ekstre bağlantılarının
ardından, tampon/hesap açıklaması ve odak önerilerinden önce gelir. DOM sırası
da görsel sırayla aynıdır. Mobil üç vade ve ödeme eylemleri korunur.

2 Aralık: Hesap/nakit ve ödenecek ekstre bağlantıları ana rakamın hemen
ardındadır. Ayın vade dağılımı gerektiğinde açılır; üç yaklaşan vade ve ödeme
eylemleri doğrudan görünür. Geçmiş/hatırlatıcılar her yeni sayfa ziyaretinde
kapalı başlar; eski `dashboard-details` tercihi okunmaz/yazılmaz. Kredi notu
bu ayrıntılardadır. Finans/snapshot hesabı değişmez. Kapsam ve testler:
`docs/UX_USAGE_REVIEW_2026-12-02.md`.

28 Kasım: **Son baktığından beri**, açık kullanıcı eylemiyle kaydedilen sunucu
okumasından sonra eklenen hareketleri gösterir; girişte checkpoint yazmaz.
İncelenecekler konu onayları kullanıcı hesabında kayıt/kanıt bazında saklanır
ve Hesaplar'daki işlem listesiyle paylaşılır. Ayrıntı ve kabul:
`docs/ACTIVITY_TRACKING.md`.

12 Kasım: Özet'teki **İncelendi** eylemi başlığın o anki kayıt kimliklerini
tarayıcıda kullanıcı bazında saklar. Yeni bir kimlik başlığı geri getirir;
gösterilecek başlık kalmayınca kutu kapanır. Hesap farkı ve diğer kayıtlar
kendi ekranlarında erişilebilir. Dövizli SMS okuma/kurtarma uyarıları
doğrulanana kadar görünür.

8 Kasım: `ForeignCardSmsNotice` İncelenecekler listesinde dövizli SMS, son
karşılaştırmadaki açık fark, hafif veri bulgusu ve aktif abonelik adaylarını
bağlantılarla toplar. Sayaç konu başlığı sayısıdır; snapshot hatasında o kaynaktan
yeni iddia verilmez. Mevcut SMS hook'u ve snapshot/saf util'ler kullanılır.
Sözleşme: `docs/SIMPLIFICATION_FLOWS_2026-11-08.md`.

7 Kasım dövizli SMS: `components/dashboard/ForeignCardSmsNotice.tsx` Özet'te
kesin TL bekleyen adet ve finansal toplamların kapsamını açıklar; Hesaplar'a
doğrudan bağlantı verir. `app/useForeignCardSms.ts` aynı kullanıcı cache'ini
Hesaplar ile paylaşır, eski sahipli hata SMS'lerini finansal etkisiz kuyruğa
kurtarır. Durum doğrulanamadığında hata/eksik kapsam görünürdür. Harcanabilir
ve borç formülleri döviz kuruyla tahmin edilmez. `docs/FOREIGN_CARD_SMS.md`.

3 Kasım senaryo denetimi: `remainingOutflow` cari ayın kalan nakit yüküne gerçek
eski açık kayıtları ve vadesiz kişisel borçları ekler. Aynı kayıt tek sayılır;
geçmişte kaydı olmayan aylık ödemeler üretilmez. Gerçek kesim/vadesi bu ay olan
scheduled taksit de nakit yüküdür. `unplacedCardIds` borcu olan, takvimi eksik
kartları bildirir; Özet ana rakam/günlük öneri yerine takvimi tamamlama bağlantısı
sunar. Plan/karar/liste/rapor/asistan aynı kapsamı gözetir. Hafif veri kontrolü
her kredi kartında takvim dahil dört kontrol yapar. Kart döngüsünde vadesiz borç
hazırlık rezervinde, senaryo forecast'ında nakit çıkışında bir kez sayılır;
senaryo tabanından ayrıca yalnız tampon + kasa rezervi düşülür.
Doğrulama: `docs/SCENARIO_FIXES_2026-11-03.md`.

3 Kasım 2026: “Ay sonuna kalan” ve aynı harcanabilir tutarı kullanan planlama,
alınacaklar, karar ekranı, rapor ve asistan tahsil edilmemiş alacakları eklemez.
`buildMonthlyCashFlow.spendableIncome` alacak hariç kalan maaşı verir;
`expectedIncome`/`projectedCash` beklenen tahsilatı içeren plan alanlarıdır.
Özet'in “Nasıl hesaplandı?” dökümü de `spendableIncome` kullanır. Tahsilat
hesap bakiyesine geçince sayılır; ilk iş günü maaş varsayımı korunur.

26 Ekim: Özet en çok üç yaklaşan vade ve tümünü açma yolunu gösterir.
Tam hesap listesi/kart dağılımı kısa bağlamsal bağlantılardır. Net değer Analiz'e
bağlanır. Kart ödeme döngüsü Kartlar'daki `cycle=1` açılır bölümüne taşındı;
Özet ayrıntılarında yalnız bağlantı kalır. Hesap, snapshot ve `safeToSpend`
formülleri değişmez. `CardPaymentCyclePanel` aynı veriyi yeni bağlamda okur.


Kalıcı Layout günlük fotoğrafı `app/useDailyNetWorthSnapshot.ts` ile başlatır.
Geçişler 4 sn beklemeyi başa döndürmez; yeni yerel gün/başarısız kayıt sonraki
gezinmede yeniden kontrol edilir. Oturum değişimi/unmount koşuyu iptal eder.
Yalnız aynı yerel günün finance cache'i kullanılır. Regresyon/ölçüm:
`docs/APP_PERFORMANCE.md`.

This note is a quick map for changes touching `/` (`DashboardPage`). Start with
`CLAUDE.md` and `docs/AI_CONTEXT_INDEX.md`; use this file after you know the
task is dashboard-specific.

## 16 Ekim 2026 — mobil vade önceliği

Dil sözlüğü eki: vadelerde “Ödeme kaydet” / “Tahsilat kaydet” açma eylemi
görünür. Aynı callback ve kanonik ödeme formu kullanılır. “Banka
karşılaştırması” bölüm adı finansal kontrol hesabını değiştirmez.

İkon/metin eki: `LineRow` mobilde ekstre/hesap adlarını kesmez;
ad/açıklamadan sonra tutar/eylem satırı gelir. Banka kontrol önerileri
“karşılaştırma” diliyle yazılır; Ekstre karşılaştırması aynı arşiv/veri
kaynağını kullanır. Öneri açıklaması iki satırla kırpılmaz. Nötr bölüm
ikonları safirdir; finansal durum rengi ve gizlilik korunur.

Ana tutarın ardından yaklaşan üç vade ve açık Öde/Tahsil et işareti gelir.
Tampon/hesap açıklaması, odak önerileri ve grafik daha aşağıdadır. Alacak ve
doğrulanamayan rezerv uyarıları korunur. Nötr vade tipleri alarm rengi taşımaz;
grafik türü kimlik paleti, gecikme durum rengiyle anlatılır. Tutar/snapshot ve
ödeme hesapları değişmedi. Gecikmeli sıralı belirme kaldırıldı.

## Responsibility

`src/pages/DashboardPage.tsx` is route orchestration. It should:

- load the shared finance snapshot through `useFinanceSnapshot`
- build memoized view-model inputs for panels and insight utilities
- compose dashboard panels from `src/components/dashboard/*`
- keep UI state local only when it is truly route-level

It should not own new finance formulas, Supabase calls, or payment/RPC side
effects. Put those in the existing utility, repository, or service layer.

## Data Flow

The dashboard reads one snapshot:

1. `src/app/useFinanceSnapshot.ts`
2. `src/data/repositories/financeSnapshotRepo.ts`
3. `src/pages/DashboardPage.tsx`
4. Pure utilities and dashboard panels

`DashboardPage` and `AnalysisPage` intentionally share the same snapshot source.
If a derived value should agree between both screens, prefer a pure utility in
`src/utils/*` over page-local filtering.

## Derived Math Ownership

Use these owners before adding dashboard math:

- net worth, cash flow, card debt, credit limits, salary, goals:
  `src/utils/financeSummary.ts`
- upcoming obligations, monthly load, dated payment/card/loan/debt rows:
  `src/utils/obligations.ts` through `src/utils/dashboardUpcoming.ts`
- attention line:
  `src/utils/attention.ts`
- focus actions (`buildFocusActions`) and reconciliation drift count:
  `src/utils/dashboardInsights.ts`
- hero number ("harcanabilir"): `src/utils/safeToSpend.ts` through
  `src/hooks/useSafeToSpend.ts` (see UX contract below)
- month strip derivation: `src/utils/dashboardMonthStrip.ts`
- forward cash projection: `src/utils/cashFlowForecast.ts` (shared owner; its
  current consumers are the purchase-decision and analysis screens, not a
  dashboard panel)

Money aggregation must use `src/utils/money.ts` helpers, or existing
`financeSummary.sum()` where the local pattern already uses it.

## Page-Local vs Shared Calculations

Keep `DashboardPage` calculations limited to orchestration glue:

- narrowing the shared snapshot to dashboard windows, such as recent history or
  current-month budgets
- combining already-derived utility results into a dashboard view model
- tiny presentation flags or counts, such as whether a panel should render
- memo dependency wiring for route-level state

Move a calculation out of `DashboardPage` when it answers a finance question,
depends on money arithmetic, repeats in another route, affects Data Health, or
needs a test name of its own. Use this default target:

| Calculation Kind | Owner |
| --- | --- |
| Product-wide financial totals, card debt splits, credit limits, salary, goals | `src/utils/financeSummary.ts` |
| Dated obligations, cash impact, next-month load | `src/utils/obligations.ts` and `src/utils/dashboardUpcoming.ts` |
| Dashboard-only insight/action ranking | `src/utils/dashboardInsights.ts` |
| Cross-screen forecast or scenario math | `src/utils/cashFlowForecast.ts` or another focused `src/utils/*` module |
| Formatting, icons, badges, visual tone | `src/components/dashboard/*` |

If a value must match Analysis, Cards, Data Health, or an RPC/trigger invariant,
the page is only a consumer. Put the rule in the shared utility and add focused
Vitest coverage there.

## Obligation Input

Dashboard upcoming items and next-month load use the same normalized obligation
input:

- `cards`
- `payments`
- `loans`
- `loanInstallments`
- `debts`
- `cardInstallments`
- `cardStatements`

Do not reimplement card statement, recurring payment, loan installment, or
personal debt date filtering inside `DashboardPage`. Add behavior to
`src/utils/obligations.ts` first, then adapt dashboard-specific presentation in
`src/utils/dashboardUpcoming.ts`.

## Panels

`src/components/dashboard/*` owns presentational dashboard panels only. These
modules may format values and choose badges/tone, but new business rules belong
in `src/utils/*`.

Current module split (post-Şerit):

- `SeritOverview.tsx`: the Şerit body of the dashboard — hero number, liquid
  account rows, upcoming dues, buffer row wiring. İlk görünüm en fazla iki odak
  maddesi gösterir; kart ödeme döngüsü ayrıntı katmanında başlar. Pure presentation; every
  number arrives precomputed from `DashboardPage`.
- `SeritMonthStrip.tsx`: the month strip chart (one of the few allowed raised
  blocks).
- `SeritBufferRow.tsx`: safety-buffer editing row (formerly the bottom of the
  removed `SafeToSpendCard`).
- `DashboardCards.tsx`: `HistorySection` (transaction history presentation).
- `DashboardInsights.tsx`: `FocusActionPanel` (focus actions list).
- `CreditScoreReminder.tsx`: always-visible Findeks summary; current score and
  last query date link to `/analiz/detay`, while a missing or 30-day-old record
  opens the new-entry modal. Reminder timing belongs to `utils/creditScore.ts`.
- `DashboardPanels.tsx`: mostly legacy — only the `FocusAction` type is still
  imported; the `DashboardHero`/`MetricTile`/`PulseCard` components have no
  live consumers.
- `dashboardPanelUtils.ts`: dead module (no imports anywhere); candidate for
  deletion.
- `StatementReminderPanel.tsx` and `ReconciliationPanel.tsx`: focused
  companion panels.

If a panel grows a complex local calculation, extract it to a utility and cover
it with focused Vitest tests.

## UX And Accessibility Contract

Dashboard panels are dense operational UI, so keep the interaction contract
predictable:

- The hero number is the Şerit "harcanabilir" figure rendered by
  `SeritOverview`; there is no signature card anymore (the old
  `SafeToSpendCard`/`DashboardHero` dark surfaces were removed with the Şerit
  redesign). Do not add duplicate summary panels above or beside it.
- The hero calculation lives in `src/utils/safeToSpend.ts` and is wired
  through `src/hooks/useSafeToSpend.ts`. Callers of `buildSafeToSpend` MUST
  pass the `reserved` (kasa reserve) input — Faz D4 guard: without it the
  same-named number differs between screens. `useKasaReserved` in the hook
  supplies it, and `src/utils/safeToSpend.guard.test.ts` enforces this in CI.
- Negative monetary values in the hero/decision rows must stay on one line at
  narrow widths (`.serit-num` tabular figures help; do not wrap the amount).
- The loading dashboard skeleton must expose a polite loading state
  (`role="status"` / `aria-busy`) while individual skeleton blocks stay
  decorative.
- Route-level load errors must be actionable. Show a clear failure title, the
  underlying message, and a retry action wired to the snapshot query.
- Optional alert panels should not leave empty grid rows or columns when there
  is no alert content. Either render the wrapper conditionally or show a useful
  positive empty state.
- Custom links/buttons used as actions, filters, or show-more toggles should
  keep a visible focus ring and a minimum 44px touch target.
- Progress bars and charts need accessible labels or summaries. Visual tooltip
  content must not be the only way to understand a chart.
- Respect `prefers-reduced-motion` for route/detail animations and CSS shimmer
  effects.

## Verification

For dashboard changes, usually run:

```bash
npm exec -- vitest run src/utils/dashboardUpcoming.test.ts src/utils/dashboardInsights.test.ts src/utils/financeSummary.test.ts
npm run lint
npm run test:unit
npm run build
```

Add browser or Playwright coverage when the change affects visible layout,
navigation, or user flow.

## 2026-09-06 — kart döngüsü
CardPaymentCyclePanel, ilk görünümü kalabalıklaştırmamak için DashboardPage ayrıntı katmanında yer alır. Hesap sahibi utils/cardPaymentCycle.ts; rezerv mevcut useSafeToSpend çıktısıdır. FocusActionPanel compact sürümü ilk iki öneriyi ayrıntı anahtarının dışında gösterir. Masaüstü vadeleri groupDashboardInstallments ile aynı kart/tarihin aksiyonsuz taksitlerini açılır gruplara toplar, ilk altı grubu gösterir. Ödeme aksiyonu taşıyan kayıt birleştirilmez. Borç çubuğu financeSummary.totalCardFutureInstallmentDebt ile dördüncü parçayı gösterir.

## 2026-09-15 — Gün ve vade sınırları

Dashboard gün damgasını dakika aralığı, focus ve visibilitychange ile yeniler; türetilmiş veri gün damgasına bağlıdır. Ayın son gününde günlük bütçe paydası en az birdir. Acil vade sayısı yalnız action taşıyan nakit çıkışlarını sayar; maaş ve karta yansıyacak bilgi taksitleri sayılmaz. Mutabakat farkı kuruş hassasiyetindedir; 1 TL altı farklar gizlenmez.

## Ay sonuna kalan dökümü (2026-10-10)

`SeritOverview` kahraman tutarının altındaki “Nasıl hesaplandı?” bölümü hazır
likit bakiye + bu ay beklenen maaş (`spendableIncome`) − kalan çıkış − tampon − kasa rezervini
aynı `useSafeToSpend` girdilerinden gösterir; yeni hesap formülü üretmez.
Maaş ilk iş günü dahil bakiyede kabul edilir; ay sonu beklenen gelire tekrar
katılmaz. Aynı gün 00/09/23 ve hafta sonu öncesi/sonrası regresyonları vardır.
Aylık yükümlülük özeti ve `cashFlowForecast` aynı gün sınırını kullanır.
Bu tarihten sonraki bir bakiye farkının gerçek veri sebebi ayrıca incelenmelidir;
gelecek ayın maaşı bugünkü “Ay sonuna kalan” tutarına dahil değildir.
