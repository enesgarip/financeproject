# AI Context Index

Kredi özeti denetimi için `src/pages/DataHealth.checks.ts`, `src/pages/DataHealth.logic.test.ts` ve [kredi kuralları](FINANCE_RULES.md#loans) birlikte okunur.


V2 ürün denetimi için [bulgular ve doğrulama](PRODUCT_QUALITY_AUDIT.md#uygulama-ve-doğrulama). Finansal örnekler `tests/e2e/v2-finance-quality.spec.ts`, kayıt ve gezinme `tests/e2e/v2-quality-flows.spec.ts`, erişim ve arama `tests/e2e/v2-quality-ux.spec.ts`. Kur paylaşımı `src/utils/valuationSync.test.ts`, sekme izin listesi `src/v2/usage.test.tsx` ve `supabase/tests/usage_insights.sql`. Çevrimdışı ilk açılış `tests/edge/serviceWorker.test.ts`, sürüm değişimi `src/lib/serviceWorkerRegistration.test.ts`.

V2 yönlendirmeleri ve sayfa kayması için [gezinti denetimi](DENGE_V2.md#gezinti-ve-kaydırma-denetimi), `src/v2/navigation.ts`, `src/v2/Shell.tsx`, `src/index.css`, `src/components/ui/use-body-scroll-lock.ts`, `tests/e2e/v2-navigation.spec.ts` ve `tests/e2e/v2-scroll.spec.ts` birlikte incelenir.

Geliştirme ajanı için [kurulum ve onay akışı](DEVELOPMENT_AGENT.md), `src/utils/agentTopics.ts`, `scripts/agent-request.mjs`, `scripts/agent-patch.mjs` ve `.github/workflows/denge-codex.yml` birlikte okunur.

Bildirim merkezi içinde finansal inceleme ve geliştirme taslakları için `src/v2/ControlCenter.tsx`, `src/v2/Development.tsx`, `src/utils/improvementCenter.ts` ve `tests/e2e/centers.spec.ts` dosyalarına bak. Veri sınırları DATA_HEALTH_ARCHITECTURE.md içinde.

Finansal güvenilirlik için `scripts/financial-integrity.sql`, `src/utils/reliability.ts`, `src/components/finance/ReliabilityDetails.tsx` ve `src/utils/expenseOutbox.ts` dosyalarına bak. Geri yükleme girişleri `DataHealthPage` ve `AssetRecovery` bileşenlerinde. Kapsam ve kısıtlar DATA_HEALTH_ARCHITECTURE.md içinde.

Belge satırı önceliği ve iş yeri normalizasyonu için `denizBankMovementParser.ts`, `transactionFingerprint.ts`, kategori önerileri için `categories.ts`, mutabakat, iade ve aylık kontrol için `activityTracking.ts` ile `ActivityTrackingPanel.tsx` dosyalarına bak.

SMS kart sorgusu için geçici hata yönetimi `supabase/functions/parse-sms/index.ts` ve `tests/edge/parseSms.test.ts` içindedir.

SMS durum özeti için `src/utils/automationHealth.ts`, `src/components/finance/SmsLogPanel.tsx` ve `tests/e2e/automation-health.spec.ts` dosyalarına bakın.

Ekstre geçmişi ve geri alma için `supabase/migrations/20261220160000_statement_versions.sql`, `supabase/tests/statement_versions.sql` ve `src/components/finance/StatementImportModal.tsx` dosyalarına bakın.

Ekstre ön kontrolü için `src/utils/statementReview.ts`, `src/components/finance/StatementImportModal.tsx` ve `tests/e2e/statement-review.spec.ts` dosyalarına bakın. Ödeme kanıtı ile devir ayrımı `src/utils/cardInstallmentCalendar.ts` içindedir.

Yayın süresi ve paralel derleme için `docs/PIPELINE.md`, `scripts/build.mjs` ve `.github/workflows/ci.yml` dosyalarına bakın.

Hesaplarım kart yerleşimi için `src/v2/Insights.tsx` ve `src/v2/v2.css`, mobil hizalama testi için `tests/e2e/v2-wallet.spec.ts` dosyalarına bakın.

Üretim görünümü ve eski bağlantılar için `src/v2/enabled.ts`, canlı kontrol ve önizleme temizliği için `scripts/promote-vercel-deployment.mjs`, `tests/e2e/auth-smoke.spec.ts` ve `docs/DENGE_V2.md` kullanılır.
Geliştirme araçlarında güvenlik güncellemeleri ve kilit dosyası denetimi için `docs/LOCAL_TESTING.md` içindeki Bağımlılık denetimi bölümüne bak.

V2 favorileri için `src/v2/useTodayPreferences.ts`, karşılaştırmalar için `src/v2/comparisonModel.ts` ve `src/v2/Comparison.tsx`, gezinme ve gizlilik için `tests/e2e/v2-today.spec.ts` kullanılır.

Mobil ödeme ve bağlantı kesintisi için `src/hooks/useFinancePaymentDrawer.ts`, `src/components/finance/AccountPaymentModal.tsx`, `src/lib/navigationSafety.ts` ve `tests/e2e/v2-mobile.spec.ts` kullanılır.

Denge simgesi için `public/icon.svg`, PWA ve paylaşım görselleri için `public/manifest.webmanifest`, `index.html`, `public/sw.js`, `src/components/AppMark.tsx` ve `docs/DENGE_V2.md` birlikte kontrol edilir.

V2 ilk kullanım ve kısmi hatalar için `src/v2/Workspace.tsx`, `src/v2/Timeline.tsx` ve `tests/e2e/v2-feedback.spec.ts`, kayıt sonrası bağlantılar için `src/hooks/useActionFeedback.ts` ve `src/v2/Shell.tsx` kullanılır.

V2 kayıt ve ödeme kontrolü için `CrudPage.tsx`, `src/v2/RecordReview.tsx`, `AccountPaymentModal.tsx`, `FinancePaymentDrawer.tsx` ve `tests/e2e/v2-forms.spec.ts` kullanılır.

Hareketlere geri dönüş ve defter filtreleri için `src/v2/Timeline.tsx`, `src/v2/timelineMemory.ts`, `src/pages/AnalysisPage.activity.tsx` ve `tests/e2e/v2.spec.ts` kullanılır.

V2 seçimi için `src/v2/enabled.ts`, ekran yerleşimi ve gezinme için `src/v2/navigation.ts`, `src/v2/Shell.tsx`, `src/components/FeatureExplorer.tsx` ve `tests/e2e/v2-navigation.spec.ts` kullanılır.

V2 arayüzü için [Denge V2](DENGE_V2.md) ve `src/v2` dizinine bak.
Günlük gösterge, kart, takvim ve varlık dağılımı için `src/v2/Workspace.tsx`, `src/v2/Insights.tsx` ve `tests/e2e/v2.spec.ts` kullanılır.

Günlük akışlar için `docs/UI_ARCHITECTURE.md` içindeki Günlük kullanım ve ayrıntılar bölümüne bak. Provizyon grupları `CardsPage.statements.tsx`, ödeme bağlantıları `paymentHistory.ts` içinde.

Kişi ve kredi seçimi için `CrudPage.tsx` içindeki `overviewSelector` ile `DebtsPage.tsx` ve `LoansPage.tsx` dosyalarına bak.

Hisse silme sonrası güncel portföy için `BorsaPage.tsx` içindeki `portfolioTrades` ve `BorsaPage.test.tsx` dosyasına bak.

Varlık türü ve ödeme yöntemiyle daraltma için `AssetsPage.tsx`, `PaymentsPage.tsx` ve `tests/e2e/simplification.spec.ts` dosyalarına bak. Planlama konularını `PlanningPage.tsx` yönetir.

Kart kapsamı ve geri dönüş için `src/pages/CardsPage.tsx`, `CardsPage.hooks.ts`, `CardsPage.list.tsx` ve `docs/CARDS_ARCHITECTURE.md` dosyalarına bak. Analiz konuları `src/pages/AnalysisPage.tsx` içinde tanımlıdır.

Görevler arası geçiş için `src/components/RelatedTasks.tsx`, aylık görünüm için `src/components/dashboard/MonthFocus.tsx`, mobil kabul için `tests/e2e/simplification.spec.ts` dosyalarına bak.

Sabit kart talimatlarında kopya kontrolü için `supabase/migrations/20261218213100_fixed_plan_evidence.sql` ve `supabase/tests/payment_sms_evidence.sql` dosyalarına bak.

İptal edilen SMS kopyası için eşleşme kanıtı `supabase/migrations/20261218155900_payment_sms_evidence.sql` ve `supabase/tests/payment_sms_evidence.sql` dosyalarında.

DenizBank çift bildirim örneği `src/utils/smsParser.test.ts` dosyasında. TL kart SMS tekrar kontrolü için `supabase/migrations/20261218160000_card_sms_delivery.sql`, `supabase/functions/parse-sms/index.ts` ve `supabase/tests/card_sms_delivery.sql` dosyalarına bak.

SMS ayrıştırma ve tekrar görünümü `src/utils/smsParser.ts`, `supabase/functions/parse-sms/index.ts`, `src/utils/smsLogGroups.ts` ve `src/components/finance/SmsLogPanel.tsx` dosyalarında.

Varlık türüne göre toplu silme akışı `src/pages/AssetsPage.bulkDelete.tsx`, `src/data/repositories/crudRepo.ts` ve `src/pages/AssetsPage.bulkDelete.test.tsx` dosyalarında.

4 Aralık varlık kullanım etiketi: `src/components/finance/AssetUsageLabel.tsx`, `src/pages/AssetsPage.tsx`; `assets.usage_label` yalnız açıklayıcıdır. Kabul: `src/components/finance/AssetUsageLabel.test.tsx`, `tests/e2e/asset-usage-label.spec.ts`, `supabase/tests/asset_usage_label.sql`. Sözleşme `docs/FINANCE_RULES.md`, migration `20261204190000_asset_usage_label.sql`.


Sadece takip kart bağlantısı: `src/components/finance/PersonalTrackingPanel.tsx`, `src/utils/personalTracking.ts`, `src/app/useFinanceSnapshot.ts`; sözleşme `docs/FINANCE_RULES.md` Sadece takip bölümünde; SQL regresyonu `supabase/tests/personal_tracking_card_link.sql`.

## Hızlı görev rotası

`CLAUDE.md` kanonik kuralları tutar. İstekle eşleşen satırdan başlayıp ilgili
belgeyi, kodu ve en yakın testi aç. Veri akışı bir sınırı aşıyorsa sonraki
katmana geç. Tarihli kayıtlar bir kararın geçmişini araştırırken kullanılabilir.

| İş | Kural / kapsam | Kod ve ilk test |
| --- | --- | --- |
| Uçtan uca ekran, kabuk ve repo görselleri | [4 Aralık tasarım incelemesi](UX_REDESIGN_2026-12-04.md), [UI mimarisi](UI_ARCHITECTURE.md), [demo galerisi](screenshots/README.md) | `src/App.tsx`, `src/index.css`, `src/components/Layout.tsx`, `src/components/navigation.ts`, `tests/e2e/layout-viewport.spec.ts`, `scripts/capture-screenshots.mjs` |
| Hesap/kart yüzeyleri ve kaynağa özel aylık harcama bağlantısı | [Kart mimarisi](CARDS_ARCHITECTURE.md), [UI mimarisi](UI_ARCHITECTURE.md) | `src/pages/CardsPage.summary.tsx`, `src/pages/CardsPage.sections.tsx`, `src/pages/CardsPage.list.tsx`, `src/pages/AnalysisPage.categories.tsx`, `src/pages/AnalysisPage.categories.test.tsx`, `tests/e2e/accounts-design.spec.ts`, `tests/e2e/accounts-flow.spec.ts` |
| Aylık harcama, kategori ayrıntısı ve Özet'te fatura takibi | [Özet mimarisi](DASHBOARD_ARCHITECTURE.md), [kategori sözleşmesi](FINANCE_RULES.md#kategori-harcaması-dönemleri) | `src/components/dashboard/MonthlySpendingPanel.tsx`, `src/components/dashboard/MonthlyBillsPanel.tsx`, `src/utils/dashboardBills.ts`, `src/utils/dashboardBills.test.ts`, `src/pages/AnalysisPage.categories.tsx`, `tests/e2e/monthly-overview.spec.ts` |
| Günlük gezinme, ekran yoğunluğu ve kullanım odaklı sadeleştirme | [2–3 Aralık UX incelemesi](UX_USAGE_REVIEW_2026-12-02.md), [UI mimarisi](UI_ARCHITECTURE.md) | `src/components/navigation.ts`, `src/components/BottomNav.tsx`, `src/components/Layout.tsx`, `src/components/HubNav.tsx`, `src/pages/CardsPage.hooks.ts`, `src/pages/CardsPage.summary.tsx`, `tests/e2e/simplification.spec.ts`, `tests/e2e/accounts-flow.spec.ts` |
| Son görülen okuma, işlem hikâyesi, inceleme, iade ve haftalık kontrol | [İşlem takibi](ACTIVITY_TRACKING.md) | `src/utils/activityTracking.ts`, `src/utils/activityTracking.test.ts`, `src/data/repositories/activityTrackingRepo.ts`, `src/components/finance/ActivityTrackingPanel.tsx`, `supabase/tests/activity_tracking.sql`, `tests/e2e/activity-tracking.spec.ts` |
| Hesap/kart akışı, toplam limit ve doğrudan ekstre ödemesi | [Kart mimarisi](CARDS_ARCHITECTURE.md), [UI mimarisi](UI_ARCHITECTURE.md) | `src/pages/CardsPage.summary.tsx`, `src/pages/CardsPage.list.tsx`, `src/pages/CardsPage.crud.tsx`, `src/pages/CardsPage.movementModal.tsx`, `src/pages/CardsPage.summary.test.tsx`, `src/pages/CardsPage.list.test.tsx`, `tests/e2e/accounts-flow.spec.ts` |
| Kart borcu, ekstre, provizyon | [Kart borcu geçişleri](CARD_DEBT_TRANSITIONS.md) | `src/utils/financeSummary.ts`, `src/utils/financeSummary.test.ts`, ilgili `supabase/tests/*.sql` |
| Özet, rezerv, harcanabilir tutar | [Özet mimarisi](DASHBOARD_ARCHITECTURE.md) | `src/utils/safeToSpend.ts`, `src/utils/safeToSpend.test.ts`, `src/hooks/useSafeToSpend.ts` |
| AI özeti kopyalama ve PDF | [Finansal raporlama](FINANCE_RULES.md#reporting-and-projection-windows) | `src/utils/financialReport.ts`, `src/utils/financialReport.test.ts`, `tests/e2e/simplification.spec.ts` |
| Özet İncelenecekler ve İncelendi | [Özet mimarisi](DASHBOARD_ARCHITECTURE.md) | `src/components/dashboard/ForeignCardSmsNotice.tsx`, `src/utils/dataHealthSummary.ts`, `tests/e2e/simplification.spec.ts` |
| Veri sağlığı ve onarım | [Veri sağlığı mimarisi](DATA_HEALTH_ARCHITECTURE.md) | `src/pages/DataHealth.logic.ts`, `src/pages/DataHealth.logic.test.ts`, ilgili RPC ve SQL testi |
| Sayfa, sekme, işlem akışı ve SMS kullanım ölçümü | [Kullanım istatistikleri](USAGE_STATISTICS.md) | `src/app/usageStatistics.ts`, `src/hooks/useUsageFlow.ts`, `src/data/repositories/usageStatisticsRepo.ts`, `src/pages/UsageStatisticsPage.tsx`, `supabase/tests/usage_insights.sql` |
| Yazma, RPC, migration veya RLS | [RPC sözleşmeleri](RPC_ACTION_REFERENCE.md), [migration kontrolü](MIGRATION_COMPATIBILITY_CHECKLIST.md) | İlgili `src/data/repositories/*` veya `src/services/*`, `src/types/database.ts`, `supabase/tests/*.sql` |
| Form, iptal ve mobil gezinme | [UI mimarisi](UI_ARCHITECTURE.md) | `src/components/CrudPage.tsx`, `src/lib/navigationSafety.ts`, `tests/e2e/audit-remediation.spec.ts` |
| Kişisel ödeme/tahsilatta isteğe bağlı hesap etkisi | [Finans kuralları](FINANCE_RULES.md#debts--receivables) | `src/components/finance/FinancePaymentDrawer.tsx`, `src/hooks/useFinancePaymentDrawer.ts`, `src/services/financePaymentActions.ts`, `supabase/tests/personal_debt_optional_account.sql`, `tests/e2e/simplification.spec.ts` |
| Form yerleşimi ve keşif kaydırması | [UI mimarisi](UI_ARCHITECTURE.md), [Ara ve keşfet](FEATURE_DISCOVERY.md) | `src/components/SimpleModal.tsx`, `src/components/CrudPage.tsx`, `src/components/FeatureExplorer.tsx`, `tests/e2e/audit-remediation.spec.ts` |
| Mobil ve masaüstü ekran taraması | [UI mimarisi](UI_ARCHITECTURE.md), [test komutları](PIPELINE.md#test-geri-bildirimi-ve-tam-kapı) | `tests/e2e/layout-viewport.spec.ts`; özet ve borçlar, varlıklar, planlama, analiz ve veri sağlığı grupları |
| Bulgu taraması ve kapanış | [Backlog](BACKLOG.md), [9 Kasım denetim kapanışı](AUDIT_REMEDIATION_2026-11-09.md) | Bulgu kimliğinden rapordaki dosya ve kabul testine geç |
| CI, test ve yayın | [Pipeline](PIPELINE.md) | `.github/workflows/ci.yml`, `.github/workflows/deploy.yml`, `tests/guards/pipeline-classification.guard.test.mjs`, `src/utils/pipeline.guard.test.ts`, `tests/e2e/auth-smoke.spec.ts`, `tests/e2e/auth-local.spec.ts` |
| Diğer alanlar | [Domain belgeleri](#domain-source-of-truth), [konu ve dosya tablosu](#konu--dosya-hızlı-türkçe-tablo) | İlgili giriş ve yanındaki test |

Geliştirirken tek test dosyasını veya `npm run test:changed` komutunu çalıştır.
Kapanışta `npm run verify` çalıştır. Migration/trigger değişikliğinde yerel
Postgres doğrulamasını ekle. Ayrıntılar [doğrulama tablosunda](#verification-ladder).

## Tarihli değişiklik kayıtları

5 Aralık ekstre/devir tekrar uyarısı: `utils/transactionFingerprint.ts`
alışveriş taksitinin `Peş. Taksit N.Tk` ve bileşen son ekini yalnız benzerlik
hesabından çıkarır; kalıcı işlem izi değişmez. `pages/DataHealth.checks.ts`
yalnız şüpheli çiftlere katılan kayıtları bulguya alır; eşit tarih/tutar diğer
taksitleri aday yapmaz. Kabul: `utils/transactionFingerprint.test.ts`,
`pages/DataHealth.logic.test.ts`. Sözleşme: `docs/DATA_HEALTH_ARCHITECTURE.md`,
`docs/CARD_DEBT_TRANSITIONS.md`. Borç, ödeme ve ledger kayıtları değişmez.
Yayın CI'ındaki mevcut mobil liste beklentisi `tests/e2e/simplification.spec.ts`
içinde hesap özeti/ilk satır ve seçili hesaba kaydırarak erişim olarak doğrulanır;
alfabetik sıradaki ikinci hesabın ilk ekrana sığması şart değildir.

23 Kasım hesap/kart akışı: limit özeti mevcut `buildCreditLimitGroups`
gruplarını toplar; ortak limit bir kez, kullanılabilir limit grup bazında
sayılır. Aşım ayrı, tanımsız limitte oran belirsizdir; gizlilik oran/çubuğu da
kapsar. Döküm erişimleri açık, plan/tahmin lazy'dir. Tek kalan ekstre doğrudan
mevcut ödeme formunu açar; çoklu dönem dökümden seçilir. Hesap işlemleri
giriş/çıkış/transfer olarak aynı servise gider. Sözleşme:
`docs/CARDS_ARCHITECTURE.md`; kabul: `tests/e2e/accounts-flow.spec.ts`.
PR #307 CI toplam JS gzip ölçümü 1060,3 kB; ölçüm + %10 ile toplam tavan
`scripts/check-bundle-size.mjs` içinde 1167 kB. Entry/vendor kapıları ayrıdır.

17 Kasım PDF kesim kapsamı: `supabase/migrations/20261117114000_statement_import_cutoff_scope.sql`
sonraki güne ait tek çekim ve taksiti geçici otomatik arşivden ayırır. Bankanın
kesim günü PDF kapsamına dahildir. Regresyon `supabase/tests/statement_import_installments.sql`.

9 Kasım düzeltme uygulaması: `docs/AUDIT_REMEDIATION_2026-11-09.md`.
`data/repositories/readAllRows.ts` PK imleciyle tam okuma ve atomik hata
sözleşmesidir; CRUD, kredi, snapshot fallback ve trend/radar okumaları kullanır.
`app/useResolvedSnapshotGoals.ts` karar/analiz hedef kaynaklarını ve güvenini paylaşır.
`services/financeOperations.ts`, `utils/operationAttempt.ts` ve
`components/finance/PendingOperationsPanel.tsx` kalıcı niyet/makbuz doğrulamasını
sunar. Migration: `supabase/migrations/20261109010000_audit_operation_receipts.sql`;
SQL: `supabase/tests/audit_operations_and_gold.sql`. Aşağıdaki 8 Kasım notları
tarama anındaki tarihsel durumdur; güncel kapanış kaydı düzeltme belgesindedir.


8 Kasım form/iptal taraması: `docs/FORM_NAV_AUDIT_2026-11-08.md`.
F01–F05: 1 P1/4 P2; birleşik M01–M23 + V01–V07 + F01–F05 + T01,
35 ürün maddesi (15 P1/20 P2), henüz düzeltme yok. F01 ölü menü tetikleyicisine
odak dönüşü; F02 pending kapanış/eski yanıt; F03 dirty kapsamı; F04 modal
jestinde arka plan refresh; F05 touchcancel boşluğu. U01 telefonda iptal sonrası
navbarın ortada kalmasıdır; tam belirti yeniden üretilemedi ve açık tutulur.
46/46 mobil Chromium/WebKit gözlemi; gerçek soft keyboard/PWA testi değildir.
Kanıt: `docs/audit-evidence/2026-11-08/form-pass/README.md`.

8 Kasım son görsel tarama: `docs/VISUAL_UI_AUDIT_2026-11-08.md`.
Yeni V01–V07 (2 P1/5 P2); birleşik M01–M23 + V01–V07 + T01,
30 ürün maddesi (14 P1/16 P2), henüz düzeltme yok. V01 bütçe kahramanı;
V02 trend birim etiketleri; V03 seçili birimin değişim/uç değerleri;
V04 uzun bakım satırı eylem kırpılması; V05 ay kapanışı kontrastı;
V06 metinli hedef boyutu; V07 komşu ikon hit alanı çakışması.
72 demo görünümü, 15/15 özel Chromium gözlemi; üretim kullanılmadı.
Kanıt: `docs/audit-evidence/2026-11-08/visual-pass/README.md`.
UI sözleşmesi `docs/UI_ARCHITECTURE.md`; bu tur davranışı değiştirmedi.

8 Kasım ikinci mantık taraması: `docs/LOGIC_UI_AUDIT_SECOND_PASS_2026-11-08.md`.
Birleşik kapsam M01–M23 + T01; 12 P1/11 P2 ürün maddesi, henüz düzeltme yok.
M12 hesap/transfer/al-sat retry; M13 native miktar parser'ı; M14 altın
projeksiyon hassasiyeti; M15 yön değişimi senkron anahtarı; M16 altın envanteri;
M17 katkılı değer retry; M18 satır içi taslak; M19 geçersiz sayı→sıfır;
M20 sohbet temizleme yarışı; M21 engelli storage; M22 uzun kredi planı;
M23 restore belirsiz sonucu. M06/M08/M10 ikinci kanıtlarla genişletildi.
Kanıt: `docs/audit-evidence/2026-11-08/second-pass/README.md`.

8 Kasım uygulama/UI mantık denetimi: `docs/LOGIC_UI_AUDIT_2026-11-08.md`.
11 ürün bulgusu + 1 test bakım bulgusu, kanıt düzeyi ve üç çözüm paketi;
düzeltmeler henüz uygulanmadı. M01/M07 kredi CRUD sonrası hata ve taksit
okuma durumu; M02 rezerv ayırma retry; M03/M04 karar güveni ve rezerv tabanı;
M05 hedef referansları; M06 gizlilik; M08 bütçe cache'i; M09 şema kapsamı;
M10 tam-geçmiş sayfalama; M11 altın birim toleransı; T01 canlı test seçicisi.
Kanıt arşivi: `docs/audit-evidence/2026-11-08/README.md`.
Geçici gözlem testleri otomatik pakette değildir; hatalı davranışı kalıcı
beklenti yapmadan, düzeltmede doğru kabul testine dönüştürülmelidir.

8 Kasım ikinci akış paketi (altın alımı kapsam dışı):
Sözleşme: `docs/LINKED_FINANCE_WORKFLOWS.md`.
`data/repositories/linkedWorkflowsRepo.ts` para girişi sınıfları ve bakım
tamamlama RPC'lerinin kaynağıdır. `components/finance/AccountIncomePanel.tsx`
Hesap hareketlerinden açılır; `components/finance/CarServiceModal.tsx` bakım
gideri/sonraki plan/geçmişi sunar. `utils/carServiceAttempt.ts` belirsiz isteği
kullanıcı+hatırlatıcı bazında saklar; `utils/carServicePlan.ts` tarih/km önerisidir.
Migration: `supabase/migrations/20261108140000_linked_finance_workflows.sql`;
kanıt: `supabase/tests/linked_finance_workflows.sql`. Ortak harcama
`pages/CardsPage.expense.tsx` araç/grup seçimlerini, `pages/CarsPage.tsx` ve
`pages/ExpenseContextsPage.tsx` çift yönlü bağlantıları kullanır. Ay kapanışı
`pages/AnalysisPage.panels.tsx`, dönüş `components/Layout.tsx` içindedir.

8 Kasım akış birleşimleri: `docs/SIMPLIFICATION_FLOWS_2026-11-08.md`.
`pages/WishlistPage.tsx` kimlikle lazy `PurchaseDecision` açar;
`pages/PurchaseDecisionPage.tsx` hızlı rota ve ortak formdur.
`components/finance/GoalMonthlyChecklist.tsx` aylık özeti rezerv eylemiyle sunar.
`app/usePriceTrends.ts` Ödemeler'deki lazy `RegularExpensesPanel` fiyat kaynağıdır
(`pages/AnalysisPage.panels.tsx`). `components/finance/CategoryBudgetControl.tsx`
cari ay/tüm kartlarda bütçe düzenler. `components/dashboard/ForeignCardSmsNotice.tsx`
ortak inceleme listesidir. `utils/featureDiscovery.ts` aboneliği Ödemeler'e bağlar.
Kanıt: `tests/e2e/simplification.spec.ts`; finans formülleri/ledger değişmez.

7 Kasım dövizli SMS: `docs/FOREIGN_CARD_SMS.md`.
`data/repositories/foreignCardSmsRepo.ts` eski hata SMS'lerini tekil alias ile
kurtarır, sayfalı bekleme listesini ve kesin TL RPC'sini sunar.
`app/useForeignCardSms.ts` Özet/Hesaplar cache'ini paylaşır;
`components/finance/ForeignCardSmsPanel.tsx` kesin TL girişi,
`components/dashboard/ForeignCardSmsNotice.tsx` toplam kapsam uyarısıdır.
`smsParser.ts`/parse-sms aynası USD/EUR/GBP birimini korur; panodan TL'ye
aktarılmaz. Migration `20261107210000_foreign_card_sms_pending.sql`: RLS,
idempotent kuyruk/tamamlama, yedek/restore. SQL: `supabase/tests/foreign_card_sms.sql`.
Mesaj hash'i yerleşik `pg_catalog.sha256` ile yazımda hesaplanır; tablo tanımı
uzantı işlevi gerektirmez. Boş DB restore kanıtı: `scripts/test-backup-restore.mjs`.

7 Kasım özellik keşfi: `docs/FEATURE_DISCOVERY.md`.
`components/FeatureExplorerLauncher.tsx` kabukta her sayfadan açar ve dizini
ilk kullanımda yükler. `components/FeatureExplorer.tsx` arama/gruplar/favorileri,
`utils/featureDiscovery.ts` 39 özellik + eş anlamlılar + yerel favori doğrulamasını
tutar. `components/FeatureSection.tsx` bölüm bağlantılarını içerik hazırken
görünür kılar; `ui/deferred-details.tsx` yeni açma isteğini taslak kaybetmeden
işler. Arama alanı `lib/navigationSafety.ts` için geçici filtre olarak işaretlidir.
320/390/1280px tarayıcı kanıtı: `tests/e2e/simplification.spec.ts`.

7 Kasım karma hedef aylık planı: `GoalMonthlyChecklist.tsx` her bileşeni
ayrı açar; aylık miktar bileşenin kendi TL/gram/çeyrek birimindedir.
`goalMonthly.ts` hedef+bileşen kapsamıyla plan/elle toplamı ayırır;
`savingsGoalsRepo.ts` iki yeni bileşen tablosunu mevcut cache'e birleştirir.
`20261107160000_component_monthly_goals.sql` RLS, bileşen+hedef+sahip FK,
cascade ve transactional restore ekler; basit hedef API'si korunur.
Sözleşme: `docs/GOAL_MONTHLY_TRACKING.md`; SQL kanıtı:
`supabase/tests/component_monthly_goals.sql`; tarayıcı: üç birimde 320px.

7 Kasım grafik bilgi kutusu: `components/charts/ChartTooltip.tsx` doğal HTML
yüksekliği ve sınıra göre konumla hem `LineChart` hem `BarChart` kutularının
kesilmesini önler; seri adı tamdır, tutar/para simgesi tek satırda kalır.
Sütun gövdesi de hover/dokunmayı yakalar. Tarayıcı kanıtı:
`tests/e2e/simplification.spec.ts` (320/390/768px, ilk/orta/son nokta,
bilgi kutusu sınırları, metin kesilmesi ve dokunma).
Görsel sözleşme: `docs/UI_ARCHITECTURE.md`.

7 Kasım kur istekleri: `lib/marketRatesClient.ts` başarısız otomatik kur
isteğinden sonra 60 saniye bekler; sayfa geçişleri bu süreyi aşamaz, elle
Yenile aşar. Başarı süreyi sıfırlar; cache zamanı ve hata kaydı korunur.
Regresyon: `lib/marketRatesClient.test.ts`. Sözleşme:
`docs/APP_PERFORMANCE.md`, canlı kayıt incelemesi:
`docs/CLIENT_ERROR_DIAGNOSTICS.md`.

7 Kasım Yapı Kredi hesap SMS'i: `utils/smsParser.ts` ve
`supabase/functions/parse-sms/index.ts` saniyeli, B016 kodlu gelen FAST/HAVALE/EFT
formatını tanır. `52***047` maskesi korunur; işlem tutarı ve güncel bakiye
ayrılır. `20261107130000_yapikredi_masked_sms_account.sql` mevcut SMS RPC
imzasını korur; `private.matches_yapikredi_sms_account` yalnız Yapı Kredi banka
hesabında tekil önek/son ek veya maskeyi eşler. Maskeli kişi adı borç/alacak
kapatmaz. Regresyon: `smsParser.test.ts`, `clipboardExpense.test.ts`,
`tests/edge/parseSms.test.ts`, `supabase/tests/yapikredi_masked_sms_account.sql`.
Finansal yan etkiler: `docs/TRANSACTION_HISTORY.md`; deploy için migration ve
parse-sms edge gerekir. Eski mesajlar kendiliğinden yeniden işlenmez.

7 Kasım mobil grafik ve aylık hedef takibi: `docs/GOAL_MONTHLY_TRACKING.md`.
`components/charts/chartUtils.ts` iki grafiğin etiket yerleşimini paylaşır;
etiket alanı/konumu çakışmayı engeller, veri noktaları korunur.
`utils/goalMonthly.ts` plan sürümüne göre aylık alım/elle toplam ve durum
türetir; `components/finance/GoalMonthlyChecklist.tsx` hedef kartından açılır.
`data/repositories/savingsGoalsRepo.ts` plan/gerçekleşme CRUD ve üç tablonun
PK sayfalı tam okumasını içerir. `app/useCrudRows.ts` altın yenilemesinde,
`app/useFinanceSnapshot.ts` finansal yazımda kullanıcıya ait aylık cache'i
yeniler. Migration: `20261107120000_goal_monthly_checklist.sql`; SQL regresyonu
`supabase/tests/goal_monthly_checklist.sql`. Yeni tablolar JSON yedek/restore
ve hedef FK cascade reset kapsamındadır. Bakiye/ledger değişmez.

4 Kasım otomasyon düzeltmeleri: `docs/AUTOMATION_FIXES_2026-11-04.md`.
AUTO-01–11 uygulandı; yayın [PR #285](https://github.com/enesgarip/financeproject/pull/285) üzerinden izlenir. Tarihsel kanıt:
`docs/AUTOMATION_AUDIT_2026-11-03.md`. `supabase/functions/_shared/automationRules.ts`
UI/edge cari tekrar ve transfer elemesini paylaşır. `app/dailyGoalSnapshots.ts`
eksik kaynak/fiyatta yazmaz; `app/useDailyNetWorthSnapshot.ts` iki başarı damgası tutar.
`cardsRepo.ts` kaynak kapsamını, `financePanelsRepo.ts` maaş için tüm hesap
olaylarını PK ile sayfalar. `notificationPreferencesRepo.ts` sağlık RPC'sini okur;
`components/finance/NotificationSettings.tsx` push desteklenmese de sonuç gösterir.
SQL: `supabase/migrations/20261103180000_automation_identity_and_health.sql`
(baş harfli kişi eşlemesi yok + bakım hata/başarı zamanı),
`supabase/migrations/20261103181000_notification_delivery_claims.sql`
(cihaz lease/sonuç + son tercih kontrolü),
`supabase/migrations/20261103182000_push_scheduler.sql` (Vault/HMAC + 15 dk cron;
yalnız release yapılandırır). Regresyon `supabase/tests/automation_identity_and_delivery.sql`.
`scripts/backup-schemas.txt` public/auth/storage/private/extensions DB yedeğinin
ortak manifestidir; owner/ACL korunur, şifreli artifact 30 gün. JSON export farklıdır.
Gerçek restore ve eşzamanlı claim scriptleri CI/production DB kapısındadır.
Kalıcı edge regresyonu `tests/edge/pushAutomation.test.ts`, Vitest ve tsc kapsamındadır.
Sonraki ürün paketi günlük eylem özeti/vade bekçisi/inceleme kutusudur.
Scheduler bootstrap secret'ı edge ile aynı `trim` sözleşmesiyle Vault'a yazar;
boş/satır-sonlu değer guard regresyonundadır.
Restore smoke testi CI'da yerel container'ın kendi parolasını içeride psql'a
aktarır; host/log'a çıkarmaz ve üretim bağlantısı kabul etmez.

3 Kasım ikinci tur senaryo/UX denetimi: `docs/SCENARIO_UX_AUDIT_2026-11-03.md`.
Kabul: `docs/SCENARIO_UX_FIXES_2026-11-03.md`. Sekiz bulgu uygulandı.
`obligations.ts` arşivli açık dönemi gerçek kesim/vadeye eşler; eski ekstrenin
ödenmesi tarihi değiştirmez. `services/financePaymentActions.ts` beş ödeme
yolunu `submit_finance_payment` üzerinden sabit işlem kimliğiyle çağırır.
`utils/paymentAttempt.ts` belirsiz niyeti kullanıcı/kaynak bazında saklar;
`hooks/useFinancePaymentDrawer.ts` aynı kimlikle doğrular ve SQL reddinde
güncel kalan/hesapları getirir. SQL `20261103120000_finance_payment_requests.sql`
private kullanıcı/UUID/hash makbuzudur; ham finans alanı ve backup kapsamı yok,
reset/restore'da tekrar koruması kalır. Regresyon: `supabase/tests/finance_payment_requests.sql`.
`app/useFinanceSnapshot.ts` kapalı Özet'i de yenilemeyi bekler (önceki kalıcı
cache teşhisi hatalıydı; kısa eski gösterim düzeltildi). `main.tsx` gezinme
korumasını router'dan önce kurar. `AccountLedgerPanel.tsx` tam geçmişte arar,
`CrudPage.tsx` başlıkları sarar. `components/FinanceDataStatus.tsx` +
`hooks/useOnlineStatus.ts` son okuma/bağlantı durumunu sunar; soğuk offline
finans cache'i yoktur. Kanıtlar: saf/hook/SQL testleri ve `tests/e2e/simplification.spec.ts`.

3 Kasım senaryo denetimi düzeltmeleri: kayıt/kanıt ve kalan sınırlar
`docs/SCENARIO_FIXES_2026-11-03.md` içinde. `cardStatement.ts` içindeki
`scheduledCardCashOutflow` aylık özet ve forecast'ın ortak taksit nakit tarihidir;
`cardPaymentCycle.ts` taksitleri yeniden eklemez. `statementProjection.ts` /
`statementEstimate.ts` taksitin gerçek gününü kesime eşler; talimat projeksiyonu
`paymentOccurrenceInMonth` başlangıç/bitiş/durumunu gözetir.
`obligations.ts` / `buildOutstandingObligations` yalnız gerçek eski açık kayıtları
ve vadesiz borçları cari ayın kalan çıkışına taşır; kayıtsız aylık borç üretmez.
`CashFlowSummary.unplacedCardIds` eksik takvimde Özet/karar/liste/plan/rapor/asistan
harcanabilir iddiasını kapatır. `dataHealthSummary.ts` kart takvimini de denetler.
`goalSources.ts` varlık kimliklerinin birleşimini sayar; `goldLedger.ts` tarih
sıralı kalan maliyet havuzunu özet ve grafikte ortak kullanır.
`AccountLedgerPanel.tsx` 8'li geçmiş sayfaları sunar; iki ledger panelinde her
türün notu gizlilik biçimleyicisinden geçer. `financeSnapshotRepo.ts` RPC ve
fallback açık ekstreleri tarih sınırından korur; fallback `cardsRepo.ts` ortak
sayfalı taksit/açık arşiv/kısmi ödeme okumalarını kullanır. SQL:
`20261103090000_debt_quantity_precision.sql`,
`20261103091000_snapshot_open_statements.sql`; regresyonlar:
`supabase/tests/debt_quantity_precision.sql`,
`supabase/tests/snapshot_open_statement_scope.sql`,
`supabase/tests/finance_snapshot_rpc.sql`, `tests/e2e/simplification.spec.ts`.

3 Kasım harcanabilir tutar: `utils/financeSummary.ts` içindeki
`CashFlowSummary.spendableIncome` tahsil edilmemiş alacakları dışarıda bırakır.
Tüm `buildSafeToSpend` tüketicileri ve Özet hesap dökümü bu alanı kullanır.
`expectedIncome`/`projectedCash` alacaklı plan/projeksiyon olarak korunur.
Tahsilat hesap bakiyesine geçince sayılır; maaş ilk iş günü kuralı aynıdır.
Sözleşme: `docs/FINANCE_RULES.md`, `docs/DASHBOARD_ARCHITECTURE.md`.
Regresyon: `financeSummary.test.ts`, `financialReport.test.ts`,
`aiContext.test.ts`, `tests/e2e/simplification.spec.ts`.

2 Kasım kategori analizi: `utils/categorySpending.ts` güncel kart dönemlerini,
gerçek arşiv bağıyla geçmiş kesim aylarını ve takvim aylarını ayrı türetir.
`pages/AnalysisPage.categories.tsx` kart/dönem seçimi, tarih aralıkları ve kategori
hareketlerini sunar; `pages/AnalysisPage.wealth.tsx` mevcut export'u korur.
`data/repositories/analysisRepo.ts` / `fetchCategorySpendingHistory` üç tablonun
tam geçmişini 500'lük PK imleciyle okur; snapshot'ın 25 ay/120 ödenmiş arşiv sınırını
kullanmaz. `app/useCategorySpendingHistory.ts` kullanıcı cache'i ortak finans
invalidation'ıyla yenilenir. Ekstrede çocuk taksit, takvim ayında alışveriş
toplamı sayılır; provizyon/iptal hariçtir. Eksik arşiv ve kapsam farkı açıklanır.
17 Kasım: `utils/statementExpenseDuplicates.ts` takvim kategorileri ve Veri
Sağlığı için dönem içinde ödenmiş SMS ile doğrulanmış tek PDF karşılığını
eşler. `pages/DataHealth.checks.ts` farklı açıklamalı eski taksit planının
doğrulanmış ve tekil devamını tanır. Regresyonlar `categorySpending.test.ts`
ve `DataHealth.logic.test.ts` içindedir.
Sözleşme: `docs/FINANCE_RULES.md`, `docs/UI_ARCHITECTURE.md`.

26 Ekim kart geçmişi eki: `CardLedgerPanel.tsx` borçlanma/ödeme/net tutarlarını
ayrı alanlarda, hareketleri 10'ar kayıtlık sayfalarda sunar. Açıklama kırpılmaz;
mobilde tutar alt satıra iner. Tüm geçmişin toplamı sayfa seçiminden bağımsızdır. Sayfa geçişi animasyonsuz liste başını görünür kılar ve listeye odak verir.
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


Last reviewed: 2026-11-07

26 Ekim sadeleştirme uygulandı: `docs/SIMPLIFICATION_PLAN_2026-10-26.md`
dört paketin son durumu ve doğrulama kaydıdır; önceki canlı kanıtlar
`docs/SIMPLIFICATION_AUDIT_2026-10-26.md` içindedir. Transfer `CardsPage.tsx`
üzerinden mevcut formu açar; `CardPaymentCyclePanel.tsx` / `CardsPaymentCycle`
Kartlar'daki isteğe bağlı döngüyü aynı snapshot/rezerv hesabıyla sunar.
Ödemeler vade/plan, Hisseler pozisyon/geçmiş görünümündedir. Plan araç seçimi
`PlanningHub.tsx` içindedir. Analiz'in kişi özeti Kişiler'e; yardımcı araçlar
Ayrıntılar'da adlandırılmış açılır bölümlere taşındı. Kaynak sözleşmeler:
`docs/UI_ARCHITECTURE.md`, `docs/UI_GLOSSARY.md`, `docs/CARDS_ARCHITECTURE.md`,
`docs/DATA_HEALTH_ARCHITECTURE.md`. Sunum ve regresyon testi;
finans hesabı/RPC/ledger/şema değişmez. Tarayıcı regresyonu:
`tests/e2e/simplification.spec.ts` (sentetik, dış ağ kapalı).

25 Ekim kart dökümü geri bildirimi: `pages/CardsPage.summary.tsx` seçili toplamı
safir vurgu, aşağı ok ve “Döküm açık · Kapat” metniyle belirtir.
`pages/CardsPage.hooks.ts` yalnız kullanıcı döküm açıp/değiştirince görünür
konuma kaydırır; hareketi azalt tercihini gözetir. `pages/CardsPage.tsx`
dökümünde sabit üst başlık payı vardır. Tekrar dokunma kapatır; doğrudan URL,
kapatma ve veri yenilemesi kaydırmaz. Sözleşme: `docs/CARDS_ARCHITECTURE.md`,
`docs/UI_ARCHITECTURE.md`; regresyon: `CardsPage.summary.test.tsx`,
`CardsPage.navigation.test.tsx`. Finans hesabı ve yazma yolları değişmez.

24 Ekim veri tazeliği denetimi: `app/useFinanceSnapshot.ts` ödeme/hareket sonrası
aynı kullanıcının finans listelerini, son hesap hareketlerini ve kart temposunu
da geçersiz kılar. `pages/AssetsPage.tsx` tüm yazma girişlerinde, `GoldPage.tsx`
gerçek asset senkron değişikliğinde bunu kullanır. `pages/CardsPage.list.tsx`
son hareketleri bakiye revizyonuyla okur; `AssetValueHistoryPanel.tsx` eski
yanıtı eler. `pages/BorsaPage.tsx` assets/defter yenilenirken karşılaştırmayı
bekletir. Bulgular/kapsam/regresyon: `docs/RENDER_DATA_FRESHNESS_2026-10-24.md`;
kalıcı sözleşme: `docs/APP_PERFORMANCE.md`, `docs/CARDS_ARCHITECTURE.md`.

Para hareketi sonrası ledger tazeliği: `components/finance/AccountLedgerPanel.tsx`
ve `CardLedgerPanel.tsx` id + `updated_at` + bakiye/borç revizyonuyla hareketleri
yeniler. Eski kayıtlar yeni tutarla karşılaştırılmaz; geciken yanıtlar elenir.
Panel içi düzeltme sürerken geçici fark önerilmez. Gerçek fark/hata korunur.
Regresyon: `components/finance/LedgerPanels.test.tsx`; sözleşme:
`docs/CARDS_ARCHITECTURE.md`. Finansal yazma/ledger hesabı değişmez.

20 Ekim CI yayın eki: Supabase yerel DB kontrol işleri ECR kotasına karşı
resmi GHCR aynasını kullanır (`SUPABASE_INTERNAL_IMAGE_REGISTRY`); sürüm ve
test kapsamı değişmez. Akış: `docs/PIPELINE.md`.

20 Ekim ayrıntılı istemci teşhisi: `lib/errorReport.ts` JS/React/Promise,
kaynak/CSP/fetch hatalarını `client_errors.diagnostics` ile toplar;
`lib/errorDiagnostics.ts` teknik bağlam sınırı ve maskeleme kaynağıdır.
`components/finance/ClientErrorsPanel.tsx` eski/yeni ayrıntı ve rapor kopyalama
yüzeyidir. Hidden source map'ler build sonunda public dist'ten çıkarılır;
production workflow sürüm artifact'ında saklar. Kapsam, mahremiyet, kayıp/sınır
koşulları ve kaynak satırına dönüş: `docs/CLIENT_ERROR_DIAGNOSTICS.md`.

Tüm kartların üç aylık ekstre tahmini: `utils/statementProjection.ts` /
`projectAllCardStatements` mevcut kart tahminlerini kesim ayına göre toplar;
en yakın kesimden başlayan üç ortak takvim ayını gösterir. Eksik kesim/vade
kartları ayrı bildirilir. `components/finance/AllCardStatementProjectionPanel.tsx`
aynı finance snapshot'tan beslenir; `pages/CardsPage.summary.tsx` içindeki
“Borç kırılımı ve dökümler” `DeferredDetails` katmanının ilk açılışına kadar
sorgu kurulmaz. Tahmin bu katmanda toplam yükün ardından yer alır; ikinci
açılır bölüm yoktur. Yükleme/hata/eksik taksit verisi sıfır
sayılmaz; gizlilik toplam ve kırılımları maskeler. Kaynak sözleşme:
`docs/CARDS_ARCHITECTURE.md`, `docs/FINANCE_RULES.md`; saf ve UI regresyonları
`statementProjection.test.ts`, `AllCardStatementProjectionPanel.test.tsx`.

Alt menü adları: `components/navigation.ts` Alınacaklar, Bütçe ve hedefler,
Hisseler ve Bakım adlarını sekme/sayfa başlığında ortak tutar. Bulgular ve
ana menü korunur. `pages/PlanningHub.tsx` araç etiketini doğrudan kaynaktan
okur; eski Liste → Alışveriş listesi istisnası yoktur. İlgili başlık ve
yönlendirmeler aynı dile uyar; rotalar ve finans davranışı değişmez.
Sözleşme: `docs/UI_GLOSSARY.md`; kayıt: `docs/UI_COPY_REVIEW.md`.

Ekstre sonrası abonelik keşfi: `utils/subscriptionDiscovery.ts` iki ayı olası,
üç ayı güçlü aday olarak ayrı okuma modeliyle sunar; tarih aralığı, aynı kart,
işyeri yazımı, ek alışveriş, zam ve Apple tutar/gün ayrımı kullanılır.
Birleşik Amazon Prime ve kısaltılmış Supercell işlemci adları birleştirilir;
kimliği eksik kurum tekrarı mevcut planla belirsizse ikinci plan önerilmez.
`components/finance/SubscriptionDiscoveryPanel.tsx` Analiz'de ve başarılı
`StatementImportModal.tsx` aktarımında ortak incele/planla yüzeyidir.
`data/repositories/cardsRepo.ts` / `fetchSubscriptionExpenses` altı aylık
hareketleri sayfalar; kayıttan önce `fetchCardPaymentMatchRows` yeniden okunur.
Mevcut `utils/subscriptions.ts` finansal tahmin hesabı değişmez; yeni aday
kullanıcı planlamadan o hesaba girmez. Analiz aylık planların toplamını ve Ödemeler yönetim bağlantısını gösterir.
Sözleşme: `docs/FINANCE_RULES.md`; regresyon: `subscriptionDiscovery.test.ts`,
`SubscriptionDiscoveryPanel.test.tsx`, `cardsRepo.test.ts`.

Abonelik aylık eşleşmesi: `utils/paymentHistory.ts` / `matchedPaymentsInMonth`
vade ayını, açık harcama bağlantısını veya eski SMS RPC sözleşmesini okur;
manuel ödeme benzerliği kanıt değildir. `components/finance/PaymentMatchStatus.tsx`
ay/tarih/gerçek tutar ve iptal/yükleme/hata durumunu gösterir. `pages/PaymentsPage.tsx`
takvim ayını izler; `pages/AnalysisPage.panels.tsx` abonelik toplamını sunar; aylık eşleşme kanıtı Ödemeler kayıtlarındadır.
`utils/obligations.ts` aylık kredi kartı talimatında manuel eylem sunmaz;
diğer ödemeler korunur. Sözleşme: `docs/FINANCE_RULES.md`, `docs/TRANSACTION_HISTORY.md`.
Tarihçe penceresi dışındaki/ilk sınır ayındaki eksik veri eşleşme yok sayılmaz;
kanıt bulunmadığında geçmişin tam yüklü olmadığı belirtilir.

Kalıcı kabukta günlük snapshot: `app/useDailyNetWorthSnapshot.ts` gezinmede
damgayı kontrol eder; çalışan koşu kesilmez/çoğaltılmaz. Yeni gün ve başarısız
kayıt sonraki gezinmede yeniden denenir; oturum değişimi/unmount iptal eder.
Regresyon: `app/useDailyNetWorthSnapshot.test.tsx`; eski günün cache'ini
kullanmama kuralı korunur. Sözleşme: `docs/APP_PERFORMANCE.md`.

16 Ekim uygulama performansı: `App.tsx` kabuğu sayfa geçişinde korur;
sayfa `PageTransition` anahtarı sürer. `pages/CardsPage.hooks.ts` kart
detaylarını `app/cardPageDataKey.ts` kullanıcı prefix'inde TanStack cache'ler;
`app/useFinanceSnapshot.ts` mutation/bakım sonrası invalidation'ı paylaşır.
Hesaplarda kesim adayı varsa ekstre kontrolü korunur; normal durumda görünmeyen
kart sorguları başlamaz. `components/ui/deferred-details.tsx` ikincil panelleri
ilk açılışta kurar, sonra taslağı korur. Ölçüm/regresyon/geri dönüş:
`docs/APP_PERFORMANCE.md`; sözleşme: `docs/CARDS_ARCHITECTURE.md`.

16 Ekim test hızlandırması: kaynak/doküman guard'ları
`tests/guards/docs.guard.test.mjs` ve `tests/guards/encoding.guard.test.mjs`
altında `scripts/run-guards.mjs` ile doğrudan Node'da koşar; eksik/boş guard
kümesi hata verir. `test:unit`/`test:coverage` bunları zorunlu
çalıştırır; CI ve verify kapsamı korunur. Yerel `test:changed`, guard'lardan
sonra `origin/main`'e göre etkilenen testleri seçer; tam kalite kapısı değildir.
`pages/DataHealth.logic.ts` saf `emptyData` kaynağıdır; actions mevcut export'u
yeniden sunar, saf test actions/repo/Supabase yüklemez. Akış: `docs/PIPELINE.md`.

16 Ekim CI/deploy hızlandırması: `.github/workflows/ci.yml` ve `deploy.yml`
checks/build'i paralel koşar; zorunlu `Lint and Build` toplama kapısıdır.
PR Lighthouse build artifact'ını erken devralır. Lint içerik cache'i,
ayrı TypeScript cache'i ve sabit CLI paket cache'i vardır. Gerekli
DB/yedek/edge/release işi başarısız, iptal veya beklenmedik skipped ise yayın
durur; gerçek koşul regresyonları `utils/pipeline.guard.test.ts`.
Ölçüm aracı `scripts/report-workflow-timings.mjs`; akış ve başlangıç ölçümü
`docs/PIPELINE.md`. README'ler, Mürekkep ve Safir demo görselleri ve çekim
rehberi `docs/screenshots/README.md` ile günceldir. PR #261 sonrası production
workflow 38949699015 101 sn sürdü; önceki 15 koşu ortalaması 125,7 sn idi.
90 sn hedeftir; gerçekleşen ilk koşu kazancı yaklaşık %20'dir.

Dil sözlüğü: `docs/UI_GLOSSARY.md` kullanıcı metinlerinin ortak kaynağıdır.
Ödeme/tahsilat düğmeleri banka işlemi yerine kayıt işlemini adlandırır;
ortak form etiketleri `services/financePaymentActions.ts`, açıklama
`components/finance/AccountPaymentModal.tsx`, önizleme `AccountSelector.tsx`.
Enum/RPC/rota ve geçmiş kayıtlar dil değişikliğine dahil değildir. Giriş
tanıtım paneli global tema token'larını miras alır; eski yeşil override yoktur.
Tanıtım rakamları “Örnek” diye adlandırılır. Kayıt: `docs/UI_COPY_REVIEW.md`.

16 Ekim ikon/metin eki: safir marka kaynağı `public/icon.svg`; 180/192/512px
PNG'ler bu SVG'den üretilir. `AppMark.tsx`, `index.html`, manifest ve push
ikonu aynı sürümlü URL'yi kullanır. PWA bandı `hooks/useTheme.ts` ile tema
zeminine uyar; Harcama ekle kısayolu doğrudan mevcut görev rotasını açar.
`components/serit/LineRow.tsx` mobilde ad/açıklama ve tutarı ayrı satırlarda
gösterir. Analiz işlem/raporları ve kart kıyasları kırpılmaz. Ödeme sekmesi
“Ödemeler”, yedi günlük grup “Önümüzdeki 7 gün”; maaş türü “Maaş”tır.
Karşılaştırma etiketleri sadeleştirildi; kayıt/düzeltme/hesap değişmedi.
Kontrol kaydı: `docs/UI_ICON_COPY_2026-10-16.md`; dil: `docs/UI_COPY_REVIEW.md`.

16 Ekim 2026: kullanıcı onaylı **Mürekkep ve Safir** görsel paketi. Tema/
hareket kaynağı `src/index.css`, metin/dolgu ayrımı `components/serit/tone.ts`.
Mobil işlem alanı `components/BottomNav.tsx` + `components/QuickActions.tsx`;
doğrudan harcama görevi mevcut `pages/CardsPage.tsx` / `pages/CardsPage.expense.tsx`
ile açılır. Hesap/kart özeti ve ekstre-vade satırları `pages/CardsPage.summary.tsx`,
nötr kart ayrıntısı `pages/CardsPage.list.tsx`. Mobil Özet vade önceliği
`components/dashboard/SeritOverview.tsx`; Yaklaşanlar/Takvim aynı projeksiyonla
`components/finance/ObligationsCalendar.tsx` (+ `ObligationsCalendar.view.test.tsx`).
Kapalı details odak regresyonu `components/ui/use-dialog-a11y.test.tsx`.
Sözleşme `docs/UI_ARCHITECTURE.md`, kontrol kaydı `docs/UI_SAPPHIRE_2026-10-16.md`.
Finans hesabı, RPC, ledger, şema ve para biçimlendirmesi değişmedi.

15 Ekim 2026 canlı kontrol eki: `match_amount` ile kullanıcı tarafından
doğrulanan sabit abonelik fiyatına, eski ayların medyanıyla daha düşük/yüksek
tutar önerilmez (`utils/paymentEstimate.ts` ve regresyonu). Kart/ödeme/ledger
yazması değişmez; değişken fatura önerileri korunur.

15 Ekim 2026: değişken fatura / abonelik eşleştirmesi kurum + kart + dönem +
tekillik kullanır. Saf TS/SQL ikizi: `utils/paymentMatching.ts` (+test),
`20261015010000_variable_bill_matching.sql`; banka kaydını yeniden borç yazmadan
bağlayan authenticated RPC: `reconcile_card_payment_expenses`. Arayüzden kurum,
abone no ve ayırt edici tutar düzenlenebilir (`pages/PaymentsPage.tsx`).
Mevcut iCloud 169,99 / ChatGPT 499,99 ayarları kullanıcı onaylıdır. Radarda
kanıtlı değişken faturanın ±%15 engeli ve planla çift sayımı kalkar; ortak Apple
satırından hizmet adı uydurulmaz. Sözleşme `docs/FINANCE_RULES.md`,
`docs/TRANSACTION_HISTORY.md`, SQL kanıtı `supabase/tests/variable_bill_matching.sql`.

15 Ekim 2026: Veri sağlığı taksit devamını bankanın gerçek `N.Tk` sırasına
çevirir; eski manuel kalan-adet planları, değişken nakit avans bileşenleri ve
son taksidin 1 kuruş farkı desteklenir. Aynı PDF'deki ayrı occurrence satırları,
aynı doğrulanmış ekstreye bağlıysa mükerrer adayı olmaz; kaynağı belirsiz veya
farklı belge/kaynak tekrarları korunur. Saf kurallar ve anonim regresyonlar:
`pages/DataHealth.checks.ts`, `pages/DataHealth.logic.test.ts`;
arşiv girdisi: `pages/DataHealth.logic.ts`. Sözleşme:
`docs/DATA_HEALTH_ARCHITECTURE.md`, `docs/CARD_DEBT_TRANSITIONS.md`.
Finans verisi, ödeme durumu ve ledger değişmez.

14 Ekim 2026 ilk uygulama (15 Ekim'de genişletildi): aynı taksit alışverişinin sonraki ekstrede ayrı
parent altında devam ettiği kesin eşleşirse tarihsel parent'ta açık devam
satırları tekrar beklenmez. Eşleşme/tekillik ve güncel planın gerçek eksiklerini
koruma: `pages/DataHealth.checks.ts`, `pages/DataHealth.logic.test.ts`.
Kaynak sözleşme: `docs/DATA_HEALTH_ARCHITECTURE.md`,
`docs/CARD_DEBT_TRANSITIONS.md`. Ödeme durumu veya finans kayıtları değişmez.

13 Ekim 2026: Kişiler ekranında `section=takip` ile “Sadece takip” bölümü
vardır. Geri beklenmeyen ödemeler `personal_tracking_entries` tablosunda,
finans snapshot'ı ve SMS eşleştirmesinden ayrı saklanır. Kaynak sözleşme:
`docs/FINANCE_RULES.md`; UI: `components/finance/PersonalTrackingPanel.tsx`,
bilgi amaçlı kişi toplamları: `utils/personalTracking.ts` (+test), veri erişimi:
`data/repositories/crudRepo.ts`. Migration:
`supabase/migrations/20261013153000_personal_tracking_entries.sql`;
CRUD/RLS/finansal etkisizlik/restore/reset kanıtı:
`supabase/tests/personal_tracking_entries.sql`. JSON yedek kapsamına dahildir.

Görsel taşma/kırpma taraması: `docs/VISUAL_REVIEW_2026-10-13.md` (19 rota;
kart köşesi, taksit/analiz tutarı, kur açıklaması, ortak satır alt metni ve
gider grubu eylem/etiketleme düzeni). Kaynak sözleşme `docs/UI_ARCHITECTURE.md`.

Kredi kartı ayrıntısının üst köşe düzeltmesi: `pages/CardsPage.list.tsx`
dekorasyon katmanı başlığın radius'unu miras alır; menü için başlık/kart
overflow-visible kalır. Borç/limit/ödeme kuralları değişmedi.

13 Ekim 2026: alınacaklara eklerken kalıcı kaydedilmeyen üç soruluk
istek/ihtiyaç testi ve canlı peşin alım değerlendirmesi vardır. Finans/kasa
verisi doğrulanmadan yorum verilmez. Tema menüsü yalnız ikonla üç mod arasında
geçişe dönüştü; altın geçmişi tek sütunlu kompakt çizgi listesidir.
Altın işlem adları form/liste/kayıt menüsü/boş durumda Alım / Satım çiftini kullanır.

Kart ayrıntısı düzeni: döküm seçenekleri ikonlu iki sütunlu menüdedir.
Kart ayarları ve kayıt geçmişi bölümünde yinelenen borç/limit
özeti, taksit listesi ve ekstre listesi kaldırıldı; bunların tek ayrıntı kaynağı
üst özet ve ilgili döküm menüsüdür. Borç/ledger kuralları değişmedi.

## Permanent Context

Gerçek kullanıcı denetimi (9–11 Eylül 2026; 29 bulgu için düzeltme uygulandı; doğrulama tablosu raporda):
`docs/USER_AUDIT_2026-09-09.md`. Doğrulanmış bulgular, Claude'dan devralınan
adaylar, test kapsamı ve kanıt kaybı notları burada; 29 bulgunun kanıt düzeyi ve dış veri/cihaz kapsam sınırları ayrıdır. Tüm olası senaryoların test edildiği iddia edilmez.
11 Eylül ekleri: saniyesiz hesap SMS reddi AUD-017, kısmi CSV yedek kapsamı AUD-018.
Borsa assets sorgusu hatasında yanlış uyuşmazlık/düzeltme önerisi AUD-019 olarak tarayıcıda doğrulandı.
Son ekler AUD-020–029: yardımcı sorgular, ay dönümü/maaş günü, negatif likit, vade/borç etiketleri, kirli form kaybı, başlık/mutabakat, Türkçe tutar ve rapor kapsamı.
Maliyet tercihi: açık senaryoları hedefle; başarılı kapsamı gerekçesiz tekrarlama, kısa sonuç raporla.

Para gösterimi (2026-09-09): `utils/formatCurrency.ts` içindeki
`formatSeritParts` / `formatSeritAmount` varsayılan iki ondalık basamak kullanır
(`12.480,62 ₺`). Görsel sözleşme: `docs/UI_ARCHITECTURE.md`.

Arayüz başlıkları, açıklamalar ve durum metinleri: `docs/UI_COPY_REVIEW.md`
(2026-09-05; ilk paket uygulandı). Kalıcı dil sözleşmesi `docs/UI_ARCHITECTURE.md`.
Ekstresini tam ödeyip günlük harcamalarını kartla yapan kullanıcı için öneri:
`docs/CARD_PAYMENT_CYCLE_PROPOSAL.md` (uygulandı).

| File | Read When | Owns |
| --- | --- | --- |
| `CLAUDE.md` | A new AI agent needs persistent repo rules before acting | Stack summary, layer boundaries, money-model warnings, deployment gotchas |
| `docs/CODEX_GUIDE.md` | A Codex session needs working rules and finish checklist | How to work in this repo with low regression risk |
| `docs/PROJECT_CONTEXT.md` | You need the product map or route/table overview | Product purpose, app structure, important domains, route model |
| `docs/UI_ARCHITECTURE.md` | You are changing shared visual language, route shells, navigation, page hierarchy, or UI primitives | Ortak görsel sistem, kabuk ve rota düzeni, form, grafik ve erişilebilirlik sözleşmesi |
| `docs/DASHBOARD_ARCHITECTURE.md` | You are changing `/` dashboard orchestration, dashboard-specific derived math, or dashboard UX/a11y behavior | Dashboard data flow, utility ownership, obligation input, panel boundaries, UX/a11y contract |
| `docs/CARDS_ARCHITECTURE.md` | You are changing `/kartlar` orchestration, card/account panels, or card page module boundaries | Cards page data flow, module map, side-effect boundaries, payment flow |
| `docs/DATA_HEALTH_ARCHITECTURE.md` | You are changing `/veri-sagligi`, data-health checks, safe fixes, undo, backup, or reset flows | Data-health lifecycle, issue/fix ownership, write safety, invariant sources |
| `docs/KNOWN_RISKS.md` | You are choosing risk level or reviewing a change | Known failure modes and where to be extra cautious |
| `docs/BACKLOG.md` | You need the next useful task | Priority backlog, 6-geçiş denetim sentezi (2026-06-23), suggested Codex tasks |
| `docs/LOCAL_TESTING.md` | You need to functionally test real RPCs locally without hitting the UI login wall | Local docker env, user-impersonation method (no password), business-rule oracle, migration/regression verification, UI-layer credential constraint |

10 Ekim 2026: `/kartlar` iki ana bölüm + URL ile seçilen kart/hesap ayrıntısı
kullanır. Toplamdan döküm açılır, ekstre/taksit menüleri yoktur. Gider grupları
`completed_at` ile geçmiş korunarak tamamlanır/yeniden açılır. Maaşın bakiyede
varsayıldığı ortak gün sınırı ilk iş gününü de kapsar; dashboard hesap dökümü
aynı nakit akışı/tampon/rezerv girdilerini gösterir.

12 Ekim 2026: sistem teması canlı izlenir; manuel harcama/taksit girişinin tek
tetikleyicisi hızlı işlem menüsüdür. Mobil hesap düzeni ve AI paylaşım raporu
genişletildi. Kanıt/kapsam: `docs/MOBILE_UI_REVIEW_2026-10-12.md`.
Kategori düzenleme, dönem hareketleri dökümünün içindedir; seçili kapsamda
düzenlenecek “Diğer” harcaması yoksa eylem pasiftir (`CategoryCleanupPanel`).

Hesaplar girişi: parametresiz `/kartlar` Hesaplar ve nakit ile açılır.
Kredi kartları bölümündeki ortak limit dökümü `CardsPage.summary.tsx` içindeki
`SharedLimitGroups` bileşenidir; mevcut `buildLimitGroupSummaries` hesabını kullanır.

## Domain Source Of Truth

| Domain | First Doc | Then Read | Notes |
| --- | --- | --- | --- |
| Card debt fields and transitions | `docs/CARD_DEBT_TRANSITIONS.md` | `src/utils/financeSummary.ts`, `src/utils/cardProvisionPosting.ts`, `src/pages/CardsPage*.tsx`, `src/components/finance/LiveReconciliationPanel.tsx`, `src/services/cardLedgerActions.ts`, latest card migrations, `supabase/tests/legacy_current_payment_allocation.sql`, `supabase/tests/provision_statement_cut_order.sql`, `supabase/tests/post_cut_provision_guard.sql` | Use this before touching `debt_amount`, `statement_debt_amount`, `current_period_spending`, `provision_amount`, card installments, bank-snapshot reconciliation, post-cut provision locks, or historical payment allocation |
| General finance rules | `docs/FINANCE_RULES.md` | Matching utility under `src/utils/*` | Broad business semantics: assets, cards, payments, loans, debts, goals, dashboard |
| Expense contexts and car operations | `docs/EXPENSE_CONTEXTS_AND_CARS.md` | `src/utils/expenseContexts.ts`, `src/utils/carExpenses.ts`, matching repositories/pages, latest context/car migration | Saf reporting annotations, source separation, fuel measurement, reminders and TCO |
| RPC-backed actions | `docs/RPC_ACTION_REFERENCE.md` | `src/data/repositories/*`, `src/services/*`, `src/types/database.ts`, migrations | Maps Supabase RPCs to user-visible actions and side effects |
| Transaction history side effects | `docs/TRANSACTION_HISTORY.md` | `docs/RPC_ACTION_REFERENCE.md`, latest finance RPC migrations, dashboard/analysis history consumers | Type/source/amount conventions for user-facing activity feed rows |
| Shared payment drawer | `docs/archive/SHARED_PAYMENT_DRAWER_PLAN.md` | `src/hooks/useFinancePaymentDrawer.ts`, `src/components/finance/FinancePaymentDrawer.tsx`, `src/components/finance/AccountPaymentModal.tsx`, `src/services/financePaymentActions.ts`, payment-owning pages | Plan and shared implementation for account-backed payment modals without changing RPC behavior |
| Release/migration compatibility | `docs/MIGRATION_COMPATIBILITY_CHECKLIST.md` | `.github/workflows/ci.yml`, `.github/workflows/deploy.yml`, `supabase/migrations/*` | Use for schema, RLS, RPC, edge function, or generated type changes |
| Banking simplification | `docs/archive/BANKING_SIMPLIFICATION_AUDIT.md` | `src/pages/CardsPage*.tsx`, `src/components/finance/*`, `docs/CARDS_ARCHITECTURE.md` | Tracks completed banking simplifications and future maintenance notes |
| Uygulama geneli denetim (2026-08-12) | `docs/APPLICATION_AUDIT_2026-08-12.md` | `docs/BACKLOG.md` | Tüm katmanların dosya dosya denetimi: kritik bulgular, ölü kod envanteri, tekrar eden yüzey haritası, faz planı |
| Pipeline/deploy | `docs/PIPELINE.md` | GitHub workflow files, `.lighthouserc.cjs`, and package scripts | CI, deploy, secrets, branch flow |

## Architecture Map

| Layer | Path | Rule |
| --- | --- | --- |
| Domain utilities | `src/utils/*` | Pure calculations and business rules. Prefer tests here. No Supabase imports. |
| Data repositories | `src/data/repositories/*` | Table reads/writes and repository-shaped Supabase access. Return `Result<T>`. |
| Services | `src/services/*` | RPC wrappers and cross-table mutation actions. Direct Supabase calls are intentional here. |
| App hooks | `src/app/*` | TanStack Query cache and use-case hooks. |
| Pages | `src/pages/*` | Route-level orchestration and UI state. Avoid burying new domain math here. |
| Components | `src/components/*` | Reusable UI, finance panels, charts (saf SVG: BarChart, LineChart + chartUtils; parça-bütün için `CompositionBar`), selectors, modals. |
| Grafik kategori rengi | `src/components/charts/vizPalette.ts`, `--viz-*` in `src/index.css` | Doğrulanmış kategorik palet: sabit slot sırası, varlığa bağlı atama, döngü yok. Kuralları `docs/UI_ARCHITECTURE.md` § Grafikler ve erişilebilirlik. |
| Database | `supabase/migrations/*` | Schema, RLS, triggers, RPCs. Treat migrations as forward-only after production. |
| Edge functions | `supabase/functions/*` | External parsing/quote/push services. Use `_shared/edge.ts` conventions. |

ESLint blocks `src/{pages,components,utils,hooks}` from importing
`src/lib/supabase`. If UI needs data, add or reuse a repository/service wrapper.

## Feature Routes

| Route | Main Files | Data/Utility Neighbors |
| --- | --- | --- |
| `/` dashboard | `docs/DASHBOARD_ARCHITECTURE.md`, `src/pages/DashboardPage.tsx`, `src/components/dashboard/*` | `src/app/useFinanceSnapshot.ts`, `src/data/repositories/financeSnapshotRepo.ts`, `src/utils/dashboard*`, `src/utils/financeSummary.ts`, `src/utils/obligations.ts` |
| `/kartlar` accounts/cards | `docs/CARDS_ARCHITECTURE.md`, `src/pages/CardsPage.tsx`, `src/pages/CardsPage.hooks.ts`, `src/pages/CardsPage.crud.tsx`, `src/pages/CardsPage.sections.tsx`, `src/pages/CardsPage.summary.tsx`, `src/pages/CardsPage.overview.tsx`, `src/pages/CardsPage.statements.tsx`, `src/pages/CardsPage.expense.tsx`, `src/pages/CardsPage.list.tsx`, `src/pages/CardsPage.helpers.ts`, `src/components/finance/RecentCardExpensesPanel.tsx` (son hareket iptali — BM-6), `src/hooks/useBalancePrivacy.tsx` | `src/data/repositories/cardsRepo.ts`, `src/data/repositories/cardAliasesRepo.ts`, `src/data/repositories/financePanelsRepo.ts`, `src/services/accountMovements.ts`, `src/utils/accountFavorites.ts` (kalıcı favorileri kararlı biçimde öne alır), `src/utils/accountLedger.ts`, `src/utils/cardStatement.ts`, `src/utils/financeSummary.ts` |
| `/odemeler` planned payments | `src/pages/PlanningHub.tsx`, `src/pages/PaymentsPage.tsx` | `src/services/financePaymentActions.ts`, `src/utils/obligations.ts`, `docs/PLANNING_MODEL_REVIEW.md`, `docs/archive/SHARED_PAYMENT_DRAWER_PLAN.md` |
| `/borclar/krediler` loans | `src/pages/LoansPage.tsx`, `src/pages/LoansPage.helpers.ts`, `src/pages/LoansPage.components.tsx` | `src/data/repositories/loansRepo.ts`, `src/services/financePaymentActions.ts`, `src/utils/financeSummary.ts`, `docs/archive/SHARED_PAYMENT_DRAWER_PLAN.md` |
| `/borclar/kisiler` personal debts | `src/pages/DebtsPage.tsx` | `src/services/financePaymentActions.ts`, `docs/archive/SHARED_PAYMENT_DRAWER_PLAN.md` |
| `/varliklar` assets | `src/pages/AssetsPage.tsx`, `src/pages/AssetsPage.tradeModal.tsx`, `src/pages/AssetsHub.tsx`, `src/pages/BorsaPage.tsx` (`/varliklar/borsa`), `src/pages/CarsPage.tsx` (`/varliklar/araclar`) | `src/data/repositories/valuationRepo.ts`, `src/data/repositories/assetValueEventsRepo.ts`, `src/services/assetTrades.ts`, `src/services/assetValueHistory.ts`, `src/components/finance/AssetValueHistoryPanel.tsx`, `src/utils/valuation*`, `src/utils/marketRates.ts`, `src/app/useCars.ts`, `src/data/repositories/carsRepo.ts` |
| `/varliklar/maas` salary | `src/pages/SalaryPage.tsx` | `src/utils/financeSummary.ts` salary helpers |
| `/analiz` reports hub | `src/pages/AnalysisHub.tsx`, `src/pages/AnalysisPage.tsx`, `src/pages/AnalysisDetailPage.tsx`, `src/pages/AnalysisPage.data.ts`, `src/pages/AnalysisPage.panels.tsx`, `src/pages/AnalysisPage.reports.tsx`, `src/pages/AnalysisPage.trends.tsx`, `src/pages/AnalysisPage.wealth.tsx`, `src/components/finance/CreditScorePanel.tsx` | `src/app/useFinanceSnapshot.ts`, `src/data/repositories/analysisRepo.ts`, `src/utils/analysisView.ts`, `src/utils/creditScore.ts`, charts |
| `/analiz/asistan` AI asistan | `src/pages/AssistantPage.tsx` | `src/app/useAiChat.ts`, `src/data/repositories/aiChatRepo.ts`, `src/lib/aiChatClient.ts`, `src/utils/aiContext.ts`, `src/hooks/useMarketRates.ts` + `src/hooks/useSafeToSpend.ts` (kur, kasa, tampon), `src/app/useCars.ts` + `data/repositories/{analysisRepo,expenseContextsRepo,wishlistRepo}.ts` (sayfadaki `useAssistantExtras` best-effort ek verisi), `supabase/functions/ai-chat` |
| `/veri-sagligi` data health hub | `docs/DATA_HEALTH_ARCHITECTURE.md`, `src/pages/DataHealthHub.tsx`, `src/pages/DataHealthPage.tsx`, `src/pages/DataHealthOperationsPage.tsx`, `src/pages/DataHealth.resolution.ts`, `src/pages/DataHealthPage.actions.ts`, `src/pages/DataHealthCardExpenseReview.tsx`, `src/pages/DataHealth.logic.ts`, `src/pages/DataHealth.checks.ts`, `src/pages/DataHealth.guide.ts`, `src/pages/DataHealth.actions.ts` | `src/data/repositories/dataHealthRepo.ts` (immutable-PK keyset pagination + optimistic singleton writes + account-wide acknowledgements), `src/services/dataHealthRepairs.ts`, `supabase/migrations/20260803120000_data_health_safe_repairs.sql`, `supabase/migrations/20260803130000_data_health_issue_acknowledgements.sql`, `supabase/tests/data_health_safe_repairs.sql`, `supabase/tests/data_health_issue_acknowledgements.sql`, payment drawer, ledger utilities, finance invariants |
| `/login` auth | `src/pages/LoginPage.tsx`, `src/auth/*` | `src/lib/supabase.ts` |

## Source-Of-Truth Matrix

| Question | Source |
| --- | --- |
| How is card debt supposed to move? | `docs/CARD_DEBT_TRANSITIONS.md` |
| Which user action calls which RPC? | `docs/RPC_ACTION_REFERENCE.md` |
| Which finance action writes transaction history? | `docs/TRANSACTION_HISTORY.md` |
| Is this migration safe to release? | `docs/MIGRATION_COMPATIBILITY_CHECKLIST.md` |
| Where does dashboard data come from? | `src/app/useFinanceSnapshot.ts` and `src/data/repositories/financeSnapshotRepo.ts` |
| Where should dashboard calculations live? | `docs/DASHBOARD_ARCHITECTURE.md`; start with its Page-Local vs Shared Calculations table |
| How should dashboard loading/error/empty/chart states behave? | `docs/DASHBOARD_ARCHITECTURE.md`; see its UX And Accessibility Contract |
| How should money be rounded/compared? | `src/utils/money.ts`; avoid new ad hoc tolerances |
| How should search text be normalized? | `src/utils/searchText.ts`; use it instead of `toLocaleLowerCase('tr-TR')` for matching/filtering |
| How are shared credit limits grouped? | `buildCreditLimitGroups` in `src/utils/financeSummary.ts` |
| How is loan summary projected? | `projectLoanSummary` in `src/utils/financeSummary.ts` plus DB trigger `sync_loan_summary` |
| How are card/account ledgers projected? | `src/utils/cardLedger.ts` (`projectCardDebt`, `projectCardSplit`), `src/utils/accountLedger.ts` |
| How are Data Health writes authorized and audited? | `src/pages/DataHealth.resolution.ts`, `src/pages/DataHealthPage.actions.ts`, `src/services/dataHealthRepairs.ts`, and `supabase/migrations/20260803120000_data_health_safe_repairs.sql` (`data_health_repair_runs` / `data_health_repair_steps`); real-DB oracle: `supabase/tests/data_health_safe_repairs.sql` |
| How does “Bu doğru, kapat” persist across devices? | `src/pages/DataHealthPage.tsx`, `src/data/repositories/dataHealthRepo.ts`, `supabase/migrations/20260803130000_data_health_issue_acknowledgements.sql`; real-DB oracle: `supabase/tests/data_health_issue_acknowledgements.sql` |
| How are monthly obligations built? | `src/utils/obligations.ts`; see `docs/PLANNING_MODEL_REVIEW.md` for why this stays a read-side projection instead of one write table. Card current-period cash dates derive from `utils/cardStatement.ts` so paid statement due dates are not reused. |

## Common Task Playbooks

### Card Debt Or Card Page Change

Read:

1. `docs/CARD_DEBT_TRANSITIONS.md`
2. `docs/CARDS_ARCHITECTURE.md`
3. `src/utils/financeSummary.ts`
4. `src/pages/CardsPage.helpers.ts`
5. The relevant `CardsPage.*.tsx` presentation module (`crud`, `sections`, `overview`, `statements`, `expense`, `list`, or `installment`)
6. Latest card-related migrations if RPC behavior changes

Verify:

- `npm exec -- vitest run src/utils/financeSummary.test.ts`
- `npm run verify` at completion

### New Or Changed RPC

Read:

1. `docs/RPC_ACTION_REFERENCE.md`
2. `docs/MIGRATION_COMPATIBILITY_CHECKLIST.md`
3. `src/types/database.ts`
4. The repository/service wrapper that will call it
5. The migration that defines it

Update:

- RPC args/return type in `src/types/database.ts`
- Repository/service wrapper
- Business-rule docs if side effects changed
- Grants in the final migration signature

### Page Refactor

Read:

1. Target page
2. `docs/KNOWN_RISKS.md`
3. The nearest utilities/repositories
4. Existing tests for utilities touched by the page

Keep behavior stable. Extract pure calculations to `src/utils/*` when possible,
then cover with focused unit tests. Do not add a new abstraction unless it
removes real duplication or isolates domain behavior.

### Data Health Change

Read:

1. `src/pages/DataHealth.logic.ts` (types + thin orchestrator)
2. `src/pages/DataHealth.checks.ts` (domain check functions)
3. `docs/DATA_HEALTH_ARCHITECTURE.md`
4. `src/pages/DataHealth.logic.test.ts`
5. `docs/KNOWN_RISKS.md`
6. `src/pages/DataHealth.guide.ts` for issue copy/presentation
7. `src/pages/DataHealth.resolution.ts` for the exhaustive primary-action policy
8. `src/pages/DataHealthCardExpenseReview.tsx` for duplicate/metadata review
9. `src/services/dataHealthRepairs.ts` and the safe-repair migration/test for
   deterministic server writes
10. `src/pages/DataHealth.actions.ts` for undo/export helpers
11. Relevant invariant helper in `src/utils/*`

Treat data-health fixes as operational writes against real user data. Prefer a
shared helper/DB invariant over a page-only corrective formula. If an expense or
any sibling installment is statement-archived, structural installment findings
must remain manual rather than rewriting historical rows. Every new issue must
resolve to a visible fix, payment, in-page review, or owner-route action; do not
use `fixable` alone as the UI authorization boundary.

For deterministic Data Health RPC changes, verify the migration and receipt/RLS
contract in real Postgres:

```bash
npm run db:seed:local
npm run db:test:data-health-safe-repairs
```

### Migration Or Release Change

Read:

1. `docs/MIGRATION_COMPATIBILITY_CHECKLIST.md`
2. `docs/PIPELINE.md`
3. `.github/workflows/ci.yml`
4. `.github/workflows/deploy.yml`
5. `.lighthouserc.cjs` when changing Lighthouse collection/assertion behavior

Use local Supabase checks when available. Build the production frontend once,
verify that artifact, and upload it with `--prebuilt --skip-domain`. Migrations
and changed edge functions must finish before scoped API promotion; a failed
production smoke check rolls traffic back to the previous deployment.

## Verification Ladder

Use the relevant checks below while iterating. Run `npm run verify` before
closing a change. Migration and trigger changes also require local Postgres.

| Risk | Targeted checks |
| --- | --- |
| Docs-only | `git diff --check` |
| Pure utility change | Targeted Vitest file or `npm run test:changed` |
| TypeScript/UI change | Targeted Vitest file or `npm run test:changed`, plus `npm run build` for type/bundle feedback |
| Route/user-flow change | Previous row plus `npm run test:e2e` when feasible |
| Migration/RPC/RLS change | Previous row plus `npm run db:reset:local`, `npm run db:lint:local`, `npm run db:audit:rls:local`, `npm run db:audit:grants:local` when local Supabase is available; `npm run db:test:all` runs every `supabase/tests/*.sql` (new files are auto-covered in CI too — no per-file wiring, S4) |
| Yeni tablo | Üsttekilere ek: migration'da **explicit `grant`** olmalı (`db:audit:grants:local` zorlar — policy'si olup grant'i olmayan tablo ölü koddur) |
| Bakım/otomatik iş RPC'si | Üsttekilere ek: `npm run db:test:catchup` (idempotency) |
| Release-critical change | `npm run ci:local` and CI green |

## Cost-Saving Status

The original cost-saving work is complete as of 2026-06-15:

- architecture notes exist for `DashboardPage`, `CardsPage`, and
  `DataHealthPage`
- dashboard calculation ownership is documented in
  `docs/DASHBOARD_ARCHITECTURE.md`
- route/component maps include the current Dashboard and DataHealth splits

Going forward, keep docs current in the same change that moves behavior,
modules, routes, repositories, or RPC contracts. Stale docs increase AI cost
more than no docs.

## Konu → Dosya (hızlı Türkçe tablo)

Bir işe başlarken keşif turu (grep fan-out) atmamak için: "şu konuya dokunacaksan
önce şu dosyalara bak." Bağlayıcı değil, başlangıç noktasıdır. (`tests/guards/docs.guard.test.mjs`
her repository + route sayfasının bu tabloda adıyla geçmesini CI'da zorlar.)

Paylaşılan veri: `src/app/useFinanceSnapshot.ts` (Dashboard + Analysis aynı cache'i
paylaşır; her sayfa süpersetini client-side daraltır). Query client: `src/app/queryClient.ts`.
CRUD listeleri: `src/app/useCrudRows.ts` — CrudPage'in 8 sayfası + AssetsPage hesap
listesi TanStack cache'inden okur (`['crud-rows', tablo, userId, sıralama]`);
tabloya CrudPage DIŞINDAN yazan bir akış eklersen `['crud-rows', tablo]` prefix'ini
invalidate et (örnek: AnalysisPage abonelik→plan, PlanningPage maaş şeridi).

| İş / konu | Önce bak (domain/util) | Veri katmanı | UI |
|---|---|---|---|
| **Bağlı harcama / bakım tamamlama / gelen para sınıflandırma** | `docs/LINKED_FINANCE_WORKFLOWS.md`, `utils/carServicePlan.ts`, `utils/carServiceAttempt.ts` | `data/repositories/linkedWorkflowsRepo.ts`, `data/repositories/cardsRepo.ts` | `components/finance/AccountIncomePanel.tsx`, `components/finance/CarServiceModal.tsx`, `pages/CardsPage.expense.tsx`, `pages/CarsPage.tsx`, `pages/ExpenseContextsPage.tsx` |
| **Ortak UI/UX tasarım sistemi, sayfa şablonu ve performans** | `docs/UI_ARCHITECTURE.md`, `index.css`, `lib/lazyWithReload.ts` (etiketli masaüstü menüsü ve mobil alt gezinme) | — | `components/Layout.tsx`, `components/BottomNav.tsx`, `components/HubNav.tsx`, `components/navigation.ts`, `components/CrudPage.tsx`, `components/ui/*`, `components/finance/FinanceUI.tsx`, `pages/LoginPage.tsx` |
| **Telefonla aynı tema / elle tema seçimi** | `hooks/useTheme.ts` (+ `hooks/useTheme.test.tsx`; `denge:theme-preference`, canlı media-query + uygulamaya dönüş + sekmeler arası tercih eşitleme) | — | `components/Layout.tsx` (yalnız ikon; Sistem → Açık → Koyu → Sistem); tarayıcı/PWA tema rengi ve yerel form renk şeması aynı seçimi izler |
| **Para hesabı/yuvarlama** | `utils/money.ts` (+ `money.test.ts`, `money.property.test.ts`) | — | — |
| **Arama / metin normalizasyonu** | `utils/searchText.ts`, `utils/categories.ts`, `utils/bankBranding.ts` | — | `components/CrudPage.tsx`, `components/QuickActions.tsx`, `components/dashboard/DashboardCards.tsx`, `pages/AnalysisPage.reports.tsx` |
| **Kart borcu / breakdown** | `utils/cardLedger.ts`, `utils/financeSummary.ts` (`clampCardBreakdown`) | `data/repositories/cardsRepo.ts`, `services/cardLedgerActions.ts`, `supabase/migrations/20260810140000_bank_model_payment.sql` (pay_card_debt residual settlement — kuruş-eşitlik reddi yok; pay_card_debt/pay_card_statement `p_skip_source_debit`), `supabase/migrations/20260802190000_protect_card_allocation_paths.sql` (existing child allocation ve archive lifecycle yalnız kanonik RPC context'i; historical archive INSERT restore için same-card RLS altında açık), `20260802200000_protect_archived_expense_edits.sql` (statement child/parent edit immutability + card→child lock order) | `pages/CardsPage.tsx` (+ `.crud.tsx`, `.helpers.ts`, `.sections.tsx`, `.overview.tsx`, `.control.tsx`, `.statements.tsx`, `.list.tsx`) |
| **Ekstre / statement döngüsü** | `utils/cardStatement.ts`, `utils/purchaseTiming.ts` (kesim günü etkisi: "bugün alırsan X gün, kesimden sonra Y gün sonra ödersin" — hızlı harcama formunda; dönem/vade matematiği ÇOĞALTILMAZ, `getCardStatementPeriod`'a delege eder), `utils/statementCycle.ts`, `utils/statementReminder.ts`, `utils/importReviewPeriod.ts`, `utils/statementImportPlan.ts` (+ test; payment/carryover/expense/**needs-review** kararı), `utils/denizBankStatementParser.ts`, `utils/yapiKrediStatementParser.ts`, `utils/importedInstallmentPlan.ts`, `utils/transactionFingerprint.ts` | `data/repositories/cardsRepo.ts` (`replaceCardStatementImport`: PDF tarihine kadar açık scope'u atomik yeniden kurar; paid/current-settled geçmiş + sonraki hareket korunur), `services/cardLedgerActions.ts`, `supabase/migrations/20260809190000_simplify_statement_installments.sql` (PDF importunda eski parent eşleştirmesi yok; yalnız cari+gelecek plan; ekstre ödeme child taksitlerden bağımsız), `supabase/migrations/20260810120000_statement_import_bank_dates.sql` (ödenmiş dönem re-import reddi; PDF kesim/vade tarihi ±7 gün içinde otoritedir), `supabase/migrations/20260810130000_statement_import_reuse_plan.sql` (carryover'da korunan parent sunucuda bulunur — her ay yeni parent açılmaz), `supabase/tests/statement_import_installments.sql`, `scripts/verify-card-statement-regression.sql` | `components/finance/StatementImportModal.tsx` (PDF authoritative replacement; tarihsel taksit sorgusu/eşleştirmesi yok, belirsiz taksit önce doğrulanır), `pages/CardsPage.tsx`, `pages/CardsPage.statements.tsx` |
| **DenizBank güncel hareket mutabakatı** | `utils/denizBankMovementParser.ts` (+ `.test.ts`; `isDenizBankMovementPdf` ekstre modalındaki yanlış dosyayı Gemini'ye göndermeden ayırır; tahmini kart talimatı gerçek tutardan farklıysa yalnız aynı karta bağlı+açıklaması uyumlu+tek aday olduğunda eşleşir, exact tutar sıkı kalır; eşleşme tuning'i `importMatch.ts`'ten; **PDF'in İKİ kolon düzeni vardır** — `Kart No`/`Kart Tipi` yalnız ek/sanal kartlı üründe basılır, tek kartlıda hiç yoktur → `CARD_COLUMNS_PATTERN` opsiyoneldir ve `cardLastFour` boş olabilir; her iki düzenin golden örneği `utils/__fixtures__/parsers/movement.denizbank-*.txt`), `utils/importMatch.ts` (+ test; movement+ekstre matcher'ın ORTAK tolerans/pencere/seçim kaynağı — tarih 7 gün, tutar max(5TL,%1), uzak pencerede açıklama zorunlu; birini gevşetip diğerini unutma tuzağını kapatır), `utils/importedInstallmentPlan.ts`, `utils/importReviewPeriod.ts`, `utils/transactionFingerprint.ts`, `utils/cardControlCenter.ts` (+ test) | `data/repositories/cardsRepo.ts` (`fetchCardExpenseMatchRows`, `fetchCardInstallmentMatchRows`, `fetchCardPaymentMatchRows`, `addCardExpense`, `recordCardInstallmentCarryover`, `payPaymentFromCardImport`, `cancelCardExpense`), `data/repositories/financePanelsRepo.ts` | `components/finance/CurrentMovementImportModal.tsx`, `components/finance/StatementImportModal.tsx` (yanlış dosya yönlendirmesi), `pages/CardsPage.tsx`, `pages/CardsPage.control.tsx`, `pages/CardsPage.list.tsx` |
| **Takvim / saat dilimi** | `docs/CARD_DEBT_TRANSITIONS.md` ("Calendar") | `supabase/migrations/20260819120000_istanbul_calendar.sql` (DB varsayılan saat dilimi Europe/Istanbul + `private.today_ist()`; `current_date` kullanan 13 para fonksiyonunu tek noktadan düzeltir), `supabase/tests/installment_intent_and_calendar.sql` | — |
| **Taksit niyeti (SMS öncesi)** | `docs/CARD_DEBT_TRANSITIONS.md` ("Installment capture around the 7-day auto-post") | `data/repositories/cardInstallmentIntentsRepo.ts`, `supabase/migrations/20260819110000_card_installment_intents.sql` (tablo + `private.apply_card_installment_intent` + `record_sms_card_expense` bağlantısı; `private.normalize_match_text` = `utils/searchText.ts` SQL ikizi) | `components/finance/CardInstallmentIntentPanel.tsx` (`/kartlar?section=ekstreler`), `components/finance/RecentCardExpensesPanel.tsx` ("Taksitlendir" onarım yolu) |
| **Taksit takvimi** | `utils/cardInstallmentCalendar.ts` (`INSTALLMENT_COUNT_OPTIONS`/`installmentChoicesWith` — taksit sayısı seçeneklerinin tek kaynağı), `utils/importedInstallmentPlan.ts` | `data/repositories/cardsRepo.ts` (`addCardExpense`, `recordCardInstallmentCarryover`; `due_month` legacy ad, gerçek taksit tarihini taşır) | `pages/CardsPage.tsx`, `pages/CardsPage.expense.tsx`, `components/finance/StatementImportModal.tsx`, `components/finance/CurrentMovementImportModal.tsx` |
| **Banka/nakit bakiyesi / hareket / mutabakat** | `utils/accountLedger.ts`, `utils/reconciliation.ts` (`STALE_AFTER_DAYS`=7; push-notify haftalık hatırlatma aynı eşiği kullanır. `cards.account_kind`: `bank` banka hesabı, `cash` fiziksel nakit cüzdanı; ikisi de `card_type=banka_karti` ile aynı ledger/RPC invariant'larını kullanır; migration/test: `20260918210000_cash_wallet_account_kind.sql`, `supabase/tests/cash_wallet.sql`. **Faz D1:** `drift` ham ölçümdür ve düzeltme sonrası DEĞİŞMEZ — DB'de `check (drift = app_amount - real_amount)`; "kapandı mı" sorusu `resolution` kolonunda: `matched`/`open`/`corrected`, NULL = eski kayıt. Durum türetirken `isUnresolvedDrift`'i kullan, `app_amount ≠ real_amount`'a BAKMA — düzeltilmiş kayıt sonsuza dek kırmızı kalır. `buildDriftHistory` sapma desenini verir), `utils/cardControlCenter.ts` (aynı invariant'ı paylaşır) | `data/repositories/financePanelsRepo.ts`, `services/accountLedgerActions.ts`, `services/accountMovements.ts` | `pages/CardsPage.tsx`, `pages/CardsPage.list.tsx`, `pages/CardsPage.control.tsx`, `components/finance/AccountSelector.tsx`, `components/finance/AccountLedgerPanel.tsx`, `components/finance/LiveReconciliationPanel.tsx`, `components/finance/CurrentMovementImportModal.tsx` |
| **Klasik banka/kart UX (IBAN, maskeleme, son hareketler, bakiye gizleme)** | `utils/accountLedger.ts`, `hooks/useBalancePrivacy.tsx`, `pages/CardsPage.helpers.ts` | `data/repositories/cardAliasesRepo.ts`, `data/repositories/financePanelsRepo.ts` | `pages/CardsPage.tsx`, `pages/CardsPage.list.tsx`, `pages/CardsPage.crud.tsx`, `components/finance/FinancePaymentDrawer.tsx` |
| **Kredi & taksitleri** | `utils/financeSummary.ts` (`projectLoanSummary`), `pages/LoansPage.helpers.ts` (ödenmiş plan koruması) | `data/repositories/loansRepo.ts` | `pages/LoansPage.tsx` |
| **Kişisel borç/alacak** | `utils/obligations.ts` (`deferReceivableDueDate`: açık alacak vadesini ay sonuna güvenli biçimde +1 takvim ayı öteler) | `services/financePaymentActions.ts` (settle/collect kısmi ödeme; `findRecentSmsAccountMovement` yönlü SMS hareketi araması), `data/repositories/crudRepo.ts` (tek tık vade güncellemesi), `supabase/migrations/20260810190000_partial_personal_debt_and_due_collision.sql` (settle_personal_debt `p_amount` = kısmi; cut_card_statement vade çakışma ötelemesi), `supabase/migrations/20260908170000_sms_personal_debt_match.sql` (**SMS ↔ alacak/borç otomatik eşleme:** `private.fold_match_text` Türkçe aksan katlama, `private.match_open_personal_debt` — kayıttaki adın her kelimesi gönderici adında TAM kelime + aynı yön + TRY + tutar ≤ değer + max(5 TL, %1); tam olarak BİR aday yoksa tahmin yok, sebep `debt_note`; `private.settle_personal_debt_internal` ortak gövde; `settle_personal_debt` yeni `p_skip_account_move` = kart ödemesindeki `p_skip_source_debit` ikizi; `record_sms_account_movement` artık **jsonb** döner: kart alanları + `matched_debt` + `debt_note` + `replayed`), `supabase/tests/partial_debt_and_due_collision.sql`, `supabase/tests/sms_personal_debt_match.sql` | `pages/DebtsPage.tsx` (`1 ay ertele` yalnız açık, vadeli alacakta), `LiabilitiesHub.tsx` |
| **Planlı ödemeler** | `utils/dashboardUpcoming.ts`, `utils/attention.ts`, `utils/financeObligationRules.ts`, `utils/paymentHistory.ts`, `utils/paymentEstimate.ts` (+test; `amount_status='estimated'` satırın tutarını gerçekleşen ödemelerin MEDYANIyla tazeleme ÖNERİSİ — otomatik yazmaz, tutar kullanıcının taahhüdüdür; eşikler %10 VE 25 TL, örnek < 2 ise susar) | `services/financePaymentActions.ts` | `pages/PaymentsPage.tsx` (kartta "Güncelle" tek tık) |
| **Manuel varlık değer geçmişi (BES/Araç/Fon/Diğer)** | `utils/assetValueEvents.ts` (+test; olay = önceki→yeni değer kuruş + dönem katkısı; **getiri = Δdeğer − katkı**, yüzde tabanı dönem başı + katkı; toplam getiri satır toplamıdır, uç fark değil — kopuk zincir hayalet kazanç üretmez) | `data/repositories/assetValueEventsRepo.ts`, `services/assetValueHistory.ts` (`update_asset_value` RPC: değer + katkı + tarih + not TEK transaction; akış satırı pozitif tutarlı, yön başlıkta), `supabase/migrations/20260908160000_asset_value_events.sql` (tablo + `assets` AFTER UPDATE trigger'ı `record_asset_value_event` — yalnız iki tarafı da manuel satır, `app.asset_event_suppress` GUC'u; eski `₺a → ₺b` başlıklı geçmiş satırları taşındı), `supabase/migrations/20260908160500_restore_asset_value_events.sql` (restore whitelist), `supabase/tests/asset_value_events.sql`. Eski yol (`recordAssetValueChange`, client'tan işaretli delta) KALDIRILDI: `transaction_history.amount >= 0` kısıtı düşüşleri sessizce yutuyordu | `components/finance/AssetValueHistoryPanel.tsx` (varlık kartında; başlıkta "İlk kayıt X · Katkı · Getiri (%)", satırda dönem → önceki→yeni · katkı · getiri; Tümü/12 ay/Bu yıl; "Değer güncelle" formu) |
| **Varlıklar / değerleme / al-sat** | `utils/valuation.ts` (**Faz D3:** `effectiveAssetValueWithSource` & kardeşleri `ValueSource` döner — `live`/`stored`/`manual`. Ekranda "canlı" yazacaksan `source === 'live'` şartını koy; `auto_valued` tek başına yetmez, kur gelmediğinde saklı değere düşülür. Birim kur `assetUnitRate`/`debtUnitRate`/`goalUnitRate`), `utils/valuationSync.ts` (değerle birlikte `valued_at` + `valuation_rate` yazar), `utils/dataConfidence.ts` (`valuationConfidence` → bayatlık rozeti), `utils/realValue.ts` | `data/repositories/valuationRepo.ts`, `services/assetTrades.ts`, `analysisRepo.ts`, `supabase/migrations/20260810180000_asset_trade_proportional_value.sql` (satışta değer miktara oransal; kârda satış serbest, tam satış hayalet değer bırakmaz), `supabase/migrations/20260811160000_valuation_freshness.sql`, `supabase/tests/asset_trade_proportional_value.sql` | `pages/AssetsPage.tsx`, `pages/AssetsPage.tradeModal.tsx`, `AssetsHub.tsx`, `pages/DebtsPage.tsx`, `components/finance/SavingsGoalsPanel.tsx`, `components/dashboard/SeritOverview.tsx` (net değerde kur yaşı uyarısı) |
| **Altın (gram/ledger)** | `utils/goldLedger.ts`, `utils/goldHoldings.ts` (+test; defter varsa defter, yoksa bağımsız altın varlıkları; çift sayım yok, miktar/ayar/maliyet/eder), `utils/goldLedgerSync.ts`, `utils/zakat.ts` | `data/repositories/goldLedgerRepo.ts` | `pages/GoldPage.tsx` (üstte toplam + tür bazında eldeki miktar/kayıtlı ayar/ortalama maliyet/eder; alım-satımlar çizgi listesi, grafik varsayılan kapalı) |
| **Maaş geçmişi** | `utils/lastUsed.ts`, `utils/financeSummary.ts` (`getCurrentSalary`, `getSalaryTrend`) | `data/repositories/crudRepo.ts` | `pages/SalaryPage.tsx` |
| **Findeks kredi notu geçmişi** | `utils/creditScore.ts` (+test; tarih sırası, son değişim, 12 kayıt trendi, 30 günlük kontrol ritmi; finans hesaplarına girmez) | `data/repositories/crudRepo.ts`, `supabase/migrations/20261006120000_credit_score_history.sql` (1–1900, aynı güne tek kayıt, own-row RLS, backup/reset sarmalları) | `components/dashboard/CreditScoreReminder.tsx` (`/` görünür özet), `components/finance/CreditScorePanel.tsx` (`/analiz/detay` geçmiş ve düzenleme) |
| **Birikim hedefleri** | `utils/savingsGoal.ts`, `utils/savingsSuggestion.ts` (aylık gerekli + nakit-akışı tavsiyesi). **DİKKAT — karma (composite) hedefte `target_amount`/`current_amount` TL DEĞİL, bileşen sayısıdır**: toplam bileşen ve hedefine ulaşan bileşen. Bunları para gibi biçimlendirme/toplama (`formatAmount`, `diffTL`) — `formatSavingsGoalAmount` kullan ya da composite'i ayıkla (`savingsSuggestion.ts`, `analysisView.buildSearchItems` guard'lı). Hedef matematiği TEK yerde: `savingsGoal.ts` + `savingsSuggestion.ts` — `financeSummary.ts`'te ikinci bir "aylık gerekli" hesabı açma, Faz D2'deki hata tam olarak iki implementasyondan birinin guard'sız kalmasıydı. **Faz D2:** sayaçlar `upsert_savings_goal` içinde `p_components`'tan türetilir, client'tan gelen değer yok sayılır — client'ta ikinci bir hesap TUTMA. **Takip kaynağı (2026-08-24):** hedef ya da bileşen `savings_goal_sources` üzerinden varlığa/kategoriye/tüm varlıklara/banka hesabına/kasa kovasına bağlanabilir; bağlı satırın `current_amount`'ı DB'de 0'dır ve tutar OKUMA ANINDA `utils/goalSources.ts` ile türetilir (canlı fiyat client'ta olduğu için DB hesaplayamaz). Hedef okuyan yeni bir yüzey açarsan ham satırı değil `resolveSavingsGoalRows` çıktısını kullan | `utils/goalSources.ts`, `utils/goalTargetAnchor.ts` (hedef TUTARININ çıpası: altın/dolar endeksi ya da "N aylık gider"; çıpalıda target_amount DB'de 0, tutar okuma anında türetilir — TÜFE kasıtlı olarak yok), `data/repositories/savingsGoalsRepo.ts`, `supabase/migrations/20260824100000_savings_goal_sources.sql`, `supabase/migrations/20260811150000_composite_goal_totals_from_components.sql`, `supabase/tests/composite_goal_totals.sql` | `components/finance/SavingsGoalsPanel.tsx` (Assets/Dashboard); surplus `pages/PlanningPage.tsx`'ten geçer |
| **Bütçe uyarıları** | `utils/budgetAlerts.ts` | `data/repositories/crudRepo.ts` | `pages/CardsPage.tsx` |
| **Dashboard özet/insight** | `utils/dashboardInsights.ts`, `utils/cashFlowForecast.ts`, `utils/dashboardUpcoming.ts`, `utils/obligations.ts`, `utils/financeObligationRules.ts`, `utils/netWorthSeries.ts`, `utils/dataHealthSummary.ts` | `data/repositories/financeSnapshotRepo.ts` (açılış snapshot'ı TEK `fetch_finance_snapshot` RPC'siyle iner — 17 sorgu yalnız RPC'siz ortam fallback'i; migration `supabase/migrations/20260824220000_fetch_finance_snapshot_rpc.sql`, sözleşme testi `supabase/tests/finance_snapshot_rpc.sql`. Pencere/sıralama değişecekse RPC gövdesi + legacy yol BİRLİKTE değişir) | `pages/DashboardPage.tsx` |
| **Gerçekleşen nakit çıkışı (rapor)** | `utils/realizedCashFlow.ts` (+ test; projeksiyon DEĞİL, işlem geçmişinden) | `financeSnapshotRepo.ts` | `pages/AnalysisPage.reports.tsx` (MonthlyReport) |
| **Günlük net değer fotoğrafı** | `utils/financeSummary.ts` (`buildFinancialPosition`) | `data/repositories/analysisRepo.ts` (`recordNetWorthSnapshot`, `fetchNetWorthSnapshots`) | `app/useDailyNetWorthSnapshot.ts` (Layout'a bağlı, günde bir) |
| **Analiz / raporlar** | `utils/analysisView.ts`, `utils/subscriptions.ts`, `utils/priceIncreaseRadar.ts`, `utils/yearEndReport.ts` (+ tests) | `data/repositories/analysisRepo.ts` | `pages/AnalysisHub.tsx`, `pages/AnalysisPage.tsx`, `pages/AnalysisDetailPage.tsx` |
| **Aktivite akışı (audit trail)** | `utils/activityFeed.ts` ("Tümü"de otomatik ledger yankısı gizlenir), `utils/historyText.ts` (SQL'in ASCII geçmiş metnini ekranda Türkçeleştirir) | `data/repositories/financePanelsRepo.ts` | `pages/AnalysisPage.activity.tsx` (ActivityFeedPanel) |
| **Arabalarım (araç gideri)** | `utils/carExpenses.ts` (+ test; toplam/ay/yıl/TCO, yakıt full-to-full ölçümü, hatırlatıcı durumu; kart-etiketli + kart-dışı manuel giderleri çift saymadan birleştirir — SAF), `utils/carTcoCard.ts`, `app/useCars.ts` | `data/repositories/carsRepo.ts` (cars/car_expenses/car_reminders CRUD + saf kart annotation'ı), `supabase/migrations/20260804120000_add_cars.sql`, `supabase/migrations/20260804150000_add_expense_contexts_and_car_operations.sql` | `pages/CarsPage.tsx` (`/varliklar/araclar`: araç, yakıt, bakım/yenileme, TCO ve indirilebilir karne), `pages/CardsPage.expense.tsx` (Hızlı harcama araç seçici), `functions/push-notify` (tarihli işe 7 gün kala) |
| **Gider bağlamları (evcil hayvan / etkinlik-proje)** | `docs/EXPENSE_CONTEXTS_AND_CARS.md`, `utils/expenseContexts.ts` (+ test; kart + kart-dışı birleşik saf mercek, bütçe burn-down), `app/useExpenseContexts.ts` | `data/repositories/expenseContextsRepo.ts` (expense_contexts/context_expenses CRUD + card_expenses.context_id annotation), `data/repositories/cardsRepo.ts` (`fetchTaggableCardExpenses`: etiketlenebilir liste = posted + provision), `supabase/migrations/20260804150000_add_expense_contexts_and_car_operations.sql`, `supabase/migrations/20260811100000_partial_provision_keeps_context.sql` (kısmi provizyon bağlamı taşır; `supabase/tests/partial_provision_context.sql`) | `pages/ExpenseContextsPage.tsx` (`/odemeler/baglamlar`: bağlam yönetimi, manuel gider, kart etiketi, proje bütçesi/burn-down) |
| **Kredi kartı borcu (Borçlar bağlamı)** | `utils/financeSummary.ts` (`cardPayableDebt`) | `hooks/useFinancePaymentDrawer.ts` | KALDIRILDI (2026-09-08): `/borclar/kartlar` (`LiabilitiesCardsPage`) yetim kalmıştı — UI-1 sekmeyi Hesaplar'ın kart bölümüne yönlendirmişti; sayfa silindi, rota `/kartlar?section=kartlar`'a yönlenir. Kart borcu tek yüzeyden (`pages/CardsPage.*`) gösterilir ve ödenir |
| **Kart tutarlılık skoru** | `utils/cardConsistency.ts` (+ test) | — | `pages/CardsPage.list.tsx` (skor badge) |
| **Taksit ufku (karar anı + bitişler)** | `utils/installmentHorizon.ts` (+test; `buildPlannedInstallmentHint` "aylık yükün ₺X→₺Y" — taban önümüzdeki ay; `findInstallmentReliefs` plan bitişleri — yalnız 'scheduled', dil "taksit yükü" nakit değil) | — | `components/finance/CardInstallmentIntentPanel.tsx` (niyet formu ipucu), `pages/CardsPage.statements.tsx` (ProvisionPanel taksit seçimi altı), `components/finance/CardInstallmentCalendarPanel.tsx` ("Yaklaşan bitişler") |
| **Ekstre tahmini (kesime az kala)** | `utils/statementEstimate.ts` (+test; ≤5 gün kala "kapanırsa ~₺X" = dönem içi kova + o ekstre ayının planlı taksitleri; "~" bilinçli — provizyon/faiz bilinemez), `utils/statementProjection.ts` (+test; önümüzdeki 3 kesim dönemi "bilinen yükler" — k=0'da E3 formülü, abonelik EKLENMEZ (çift sayma); k≥1'de taksit + kart abonelik medyanı + karta talimatlı aylık ödeme; tempo tabanı toplam DIŞI ayrı satır) | — | `pages/CardsPage.list.tsx` (kredi kartı satırında CardDatum; detay genişlemesinde `components/finance/CardStatementProjectionPanel.tsx` — opt-in, E3'ün ≤5 gün pencere disiplinine bilinçli saygı) |
| **Dönem harcama temposu** | `utils/statementPace.ts` (+test; cari dönem vs önceki dönemin aynı gün-offset'i, iki yaka da card_expenses'ten — borç kovasıyla kaynak karıştırılmaz; önceki dönem boşsa susar) | `data/repositories/cardsRepo.ts` (`fetchExpensePaceRows`: son 70 gün hafif satırlar, tek toplu sorgu) | `pages/CardsPage.list.tsx` (kredi kartı satırında nötr tek satır) |
| **Bütçe & birikim hedefleri (planlama)** | `utils/savingsGoal.ts`, `utils/budgetAlerts.ts` (`buildBudgetUsage` maaş alır, çıpayı çözer), `utils/budgetAnchor.ts` (+test; limit çıpası avg_spend/salary_pct — çıpalı satırda limit 0 saklanır; bayat limit önerisi medyan+eşik; ay devri listesi), `utils/goalSnapshots.ts` (+test; günlük hedef fotoğrafına girecek satırlar — tempo/varış tahmini tarihçesi, tutar hedefin KENDİ biriminde), `utils/goalEta.ts` (+test; son 90 günden gerçekleşen tempo + varış tahmini — min 45 gün/2 ay gate'i, tempo ≤ 0'da tarih uydurulmaz), `utils/budgetBridge.ts` (+test; ayın son 3 gününde bütçe artığını en çok isteyen kovalı hedefe tek tık — localStorage ay damgalı) | `data/repositories/savingsGoalsRepo.ts`, `data/repositories/analysisRepo.ts` (`recordSavingsGoalSnapshots` + `fetchSavingsGoalSnapshots`), `supabase/migrations/20260825090000_savings_goal_snapshots.sql`, `supabase/migrations/20260825120000_budget_limit_anchor.sql` (+ikisinin `supabase/tests/*.sql` testleri) | `pages/PlanningHub.tsx`, `pages/PlanningPage.tsx` (bütçe formu çıpa seçimi + canlı önizleme; tek-tık devir/güncelleme yazmaları), `pages/AnalysisPage.panels.tsx` (`BudgetProgress` rozet+şeritler), `components/finance/SavingsGoalsPanel.tsx`, `app/useDailyNetWorthSnapshot.ts` + `app/dailyGoalSnapshots.ts` (günlük yazım; gövde lazy modülde — entry bütçesi) |
| **Kasa modu (bucket → gerçek harcanabilir)** | `utils/kasaMode.ts` (+test; likit − rezerve), `utils/safeToSpend.ts` (`reserved` alanı), `utils/goalBucket.ts` (+test; hedefe bağlı kovanın aylık planı, "bu ay ayrıldı mı", kova hedefin KAYNAĞI mı; `dominantBucketGoal` — budgetBridge + Vazgeçme Kazancı'nın ortak "asıl beslenen kovalı hedef" seçicisi), `utils/foregoneGain.ts` (+test; Alsam mı? "vazgeçtim → hedefe ayır" önizlemesi — tempo gate'i geçilmemişse tarih uydurulmaz), `app/savingsGoalSnapshotsKey.ts` (paylaşılan snapshot sorgu anahtarı) | `data/repositories/kasaBucketsRepo.ts` (`contributeToGoalBucket` → RPC; artırım sunucuda), `supabase/migrations/20260728120000_add_kasa_buckets.sql`, `supabase/migrations/20260824140000_goal_bucket_link.sql` (hedef bağı + ay damgası), `supabase/tests/goal_bucket_contribution.sql` | `components/finance/KasaModuPanel.tsx` (PlanningPage), `components/finance/SavingsGoalsPanel.tsx` (hedef kartında "Ayır"), `hooks/useSafeToSpend.ts` (rezerve düşülür; `useKasaBuckets` kova listesini de verir) |
| **Alışveriş listesi** | `utils/wishlistPlan.ts` (+test; mevcut nakit + aylık harcanabilir + altı aylık peşin etki; tampon/kasa tabanı ve hedef payı), `utils/wishlistIntent.ts` (üç soruluk, kalıcı kaydedilmeyen istek/ihtiyaç testi), `utils/wishlistAge.ts` (+test; 30 gün rozetleri), `utils/purchaseEffort.ts` (+test; iş günü / çıkış günü / hedef payı) | `data/repositories/wishlistRepo.ts`, `hooks/useWishlistItems.ts` (paylaşılan sorgu + `WISHLIST_QUERY_KEY`) | `pages/WishlistPage.tsx` (snapshot + rezerv doğrulanmadan finansal yorum yok), `pages/WishlistPage.assessment.tsx` (ekleme testi ve ortak yorum sunumu), `pages/PurchaseDecisionPage.tsx` (liste köprüsü; `?tutar=` ile ters yön) |
| **Finansal rapor (PDF/AI paylaşım)** | `utils/financialReport.ts` (+test; son okuma, harcanabilir, gecikmiş ödeme ve 7/30 günlük yük, eş gün harcama/kategori ve tarihli net değer değişimi, anonim kart/kredi/hedef) | `app/useFinanceSnapshot.ts` (tam ekstre + kısmi ödeme + hedef kaynakları), `pages/AnalysisPage.data.ts` (net değer geçmişi), `hooks/useMarketRates.ts`, `hooks/useSafeToSpend.ts` (kasa + tampon) | `pages/AnalysisPage.reports.tsx` (önizleme, pano ve PDF), `tests/e2e/simplification.spec.ts` |
| **Aylık özet / kategori dağılımı** | `utils/monthlySummary.ts`, `utils/categorySpending.ts` (+test; kartın güncel dönemi / geçmiş kesim ayı / takvim ayı) | `data/repositories/analysisRepo.ts` (tam kategori geçmişi), `app/useCategorySpendingHistory.ts` | `pages/AnalysisPage.reports.tsx` (MonthlyReport), `pages/AnalysisPage.categories.tsx` (kart/dönem seçimi + kategoriden 10'lu hareket listesi) |
| **Abonelik / sabit gider yönetimi** | `utils/paymentMatching.ts` (+test; kurum/ref/tutar SQL ikizi), `utils/subscriptions.ts` (+test; aynı kart ≥3 ay, tanınan tekil faturada değişken tutar, diğerinde ±%15; `buildSubscriptionPaymentDraft` tek tık "Planla" → bank_auto+kart bağlı aylık ödeme, yalnız kredi kartı kaynaklı — çift sayma yok; `subscriptionAlreadyPlanned` rozeti) | `data/repositories/cardsRepo.ts` (`reconcileCardPaymentExpenses`), `financeSnapshotRepo.ts` (bakım), `supabase/tests/variable_bill_matching.sql` | `pages/PaymentsPage.tsx` (kurum/abone no/tutar), `pages/AnalysisPage.panels.tsx` (SubscriptionsPanel; yazma `saveCrudRow('payments')`) |
| **Paylaşılabilir özet kartı** | `utils/shareableCard.ts` | — | `pages/AnalysisPage.reports.tsx` (MonthlyReport "Kart" butonu) |
| **Yıl sonu finansal rapor** | `utils/yearEndReport.ts` | — | `pages/AnalysisPage.reports.tsx` (YearEndReport) |
| **Forecast / senaryo / FIRE / enflasyon** | `utils/cashFlowForecast.ts`, `utils/scenarioForecast.ts`, `utils/financeObligationRules.ts`, `utils/inflationShield.ts` | `financeSnapshotRepo.ts` | `pages/DashboardPage.tsx`, `pages/AnalysisPage.tsx`, `pages/AnalysisDetailPage.tsx` |
| **Veri sağlığı / onarım** | `pages/DataHealth.logic.ts` (types + orchestrator), `pages/DataHealth.checks.ts` (domain checks), `utils/financeSummary.ts` (trigger TS ikizleri), `utils/transactionFingerprint.ts` (kart harcaması duplicate/fingerprint) | `data/repositories/dataHealthRepo.ts` | `pages/DataHealthHub.tsx`, `pages/DataHealthPage.tsx`, `pages/DataHealthOperationsPage.tsx` |
| **Kategori eşleme (tr-TR tuzağı)** | `utils/categories.ts` (`normalizeDescription`; import parser'ları `CategoryMemory` parametresi alır; **kanonik liste burada — DEĞİŞTİRİRSEN 4 aynayı da güncelle:** `supabase/functions/parse-sms/index.ts` `CATEGORY_RULES`, `supabase/functions/parse-receipt/index.ts` `CATEGORIES`, `utils/denizBankStatementParser.ts` `SECTION_CATEGORY`, ve safe-repair RPC'sindeki beyaz liste — kategori DB'de serbest metindir, yeniden adlandırma mevcut satırları güncelleyen bir migration ister; örnek: `20260816120000_rename_yemek_category.sql`. **Kategori EKLERKEN `components/charts/vizPalette.ts` + `index.css` `--viz-N` de büyümeli** — slot yetmezse yeni kategori sessizce nötre düşer ve grafikte "Diğer" ile aynı renk olur; `vizPalette.test.ts` bunu kırar. Eşleşme `foldForMatch` ile aksan-katlanmış uzayda yapılır ama `normalizeDescription` CategoryMemory anahtarıdır, ona DOKUNMA) | `data/repositories/categoryMemoryRepo.ts`, `data/repositories/cardsRepo.ts` (`fetchUncategorizedExpenses`, `updateCardExpenseCategory`) | `components/finance/CategoryCleanupPanel.tsx` (`/kartlar?section=islemler` "Diğer" eritme) |
| **Son harcamayı tekrarla** | `utils/expenseRepeat.ts` (+test; açıklamaya göre tekilleştir) | `data/repositories/cardsRepo.ts` (`fetchRecentCardExpenses`) | `pages/CardsPage.expense.tsx` (Hızlı harcama üstündeki tekrarla çipleri) |
| **Yedek / backup** | `utils/backup.ts` (+ `backup.test.ts`, `backup.restore.test.ts`; ledgers, operasyon logları ve immutable current-settlement kanıtı export-only; alias/dismiss/push/wishlist/kasa/notification preferences restore edilir; malformed rows reset öncesi reddedilir; **restore RPC-öncelikli** — `restoreViaTransactionalRpc` null dönerse (RPC deploy değil) eski REST replay fallback'i) | `data/repositories/backupRepo.ts` (keyset export + transactional reset RPC + `restoreViaTransactionalRpc`), `supabase/migrations/20260826090000_transactional_restore.sql` (**tek-transaction restore**: reset + parent-first replay + mevcut-kolon insert (eski yedekte DEFAULT korunur) + settlement sıyırma + çapraz-parent sahiplik doğrulaması; kanıt `supabase/tests/transactional_restore.sql`), `supabase/migrations/20260802170000_complete_backup_reset_scope.sql` (reset kapsamı) | (DataHealth) |
| **İstemci hata izleme (Sentry'siz)** | `lib/errorReport.ts`, `lib/errorDiagnostics.ts` (+ testler; JS/React/Promise/kaynak/CSP/fetch, 50 olay/oturum, 20 bellek kuyruğu, üç idempotent deneme, 90 gün retention); `docs/CLIENT_ERROR_DIAGNOSTICS.md`; `scripts/archive-source-maps.mjs`, `scripts/trace-client-error.mjs`, `tests/guards/source-maps.guard.test.mjs` | `data/repositories/clientErrorsRepo.ts` (okuma + temizleme), `supabase/migrations/20260826180000_client_errors.sql`, `supabase/migrations/20261020220000_client_error_diagnostics.sql` (own-row RLS, sınırlı JSON bağlam, UPDATE yok); `supabase/tests/client_error_diagnostics.sql` | `components/finance/ClientErrorsPanel.tsx` (+ test; ayrıntı/kopyalama), `components/AppErrorBoundary.tsx`, `src/main.tsx` (PROD'da hemen dinamik kurulum) |
| **Kullanım istatistikleri** | `app/usageStatistics.ts`, `lib/usageTelemetry.ts`, `utils/usageStatistics.ts`, `hooks/useUsageFlow.ts` (+ test), [olay sözleşmesi](USAGE_STATISTICS.md) | `data/repositories/usageStatisticsRepo.ts`, `supabase/migrations/20261112120000_usage_statistics.sql`, `supabase/migrations/20261112140000_usage_insights.sql`, `supabase/tests/usage_statistics.sql`, `supabase/tests/usage_insights.sql` | `pages/UsageStatisticsPage.tsx` ve `pages/UsageStatisticsPage.insights.tsx` (Kontrol › Kullanım), `src/App.tsx` (sayfa açılışı) |
| **Push bildirim** | `utils/notificationPreferences.ts` (+test; tür→tercih + sessiz saat, edge ikizi; `quietHoursMuteDailyPush` — 07:00 başlangıcı sessizse UI ertelemeyi açıklar; DB cron 15 dakikada bir yeniden değerlendirir), `utils/salaryDeposit.ts` (+test; maaş yatışı tespiti ±%10 — edge ikizi + PlanningPage maaş şeridi; `findSalaryChangeCandidate` maaş değişikliği önerisi — transfer bacağı elemeli, tek tık salary_history satırı) | `data/repositories/pushSubscriptionsRepo.ts`, `data/repositories/notificationPreferencesRepo.ts` (tercih upsert + son gönderim), `services/pushNotifications.ts`, `lib/pushClient.ts` (`syncPushSubscription` + `shouldSyncPushSubscription`; 410/endpoint rotasyonuyla ölen aboneliği sessizce onarır — opt-out bayrağı kullanıcı kapatmasını korur), `hooks/usePushSubscriptionSync.ts` (açılışta onarım), `supabase/migrations/20260617102826_add_notification_log.sql`, `supabase/migrations/20260729120000_add_notification_preferences.sql`, `supabase/migrations/20260819100000_provision_installment_reminder_pref.sql` (`provisions_enabled`), `supabase/migrations/20260824200000_goal_contribution_reminder_pref.sql` (`goals_enabled`), `supabase/migrations/20260826150000_sms_alerts_pref.sql` (`sms_alerts_enabled`), `.github/workflows/push-notify.yml` | `supabase/functions/push-notify` (tercih/sessiz-saat kapısı; `provision_installment_pending`, `provision_statement_cut_risk` — kesime ≤2 gün kala hâlâ provizyonda olan ve kesim koşusuna dek stale eşiğini dolduramayacak işlemler, kart+kesim tarihi dedupe'uyla ekstre başına tek gönderim, provisions_enabled'a bağlı — ve `goal_contribution_due` adayları — ikincisi ayın 2-5'inde YA DA maaş yatışı tespit edildiyse 2-12'de, hedefe bağlı kovaya o ay ayırma yapılmadıysa; yatışta metin "maaş yattı görünüyor" olur; bildirimde TUTAR YOK çünkü kaynağa bağlı hedefin current_amount'ı DB'de 0'dır; `card_statement_cut_receipt` — kesim sabahı KESİNLEŞEN ekstre tutarı + vade, 48 saat pencere sessiz-saat telafisi, dedupe archive.id, statements_enabled'a bağlı; `sms_failure_daily` — son 26 saatte status='error' sms_log satırı varsa günde tek toplu uyarı, NULL user satırları SMS_OWNER_USER_ID'ye sayılır, parse-sms artık hata satırlarına da sahip damgası basar ki RLS'li panel gösterebilsin), `public/sw.js`, `components/finance/NotificationSettings.tsx` (tür toggle + sessiz saat + son gönderim) |
| **SMS harcama otomasyonu** | `utils/smsParser.ts` (+test; canlı edge parser aynası, DenizBank format/tutar/+03:00; gelen FAST/HAVALE/EFT SMS'inde gönderici adı `counterparty` — kişisel alacak eşlemesinin girdisi, bkz. "Kişisel borç/alacak" satırı), `utils/clipboardExpense.ts` (+test; "Panodan doldur" — pano metnini SMS aynası + TL-tutar fallback'ıyla form ön-doldurmasına çevirir; kart SMS'i source='sms' + webhook hash şeması → çift yönlü DB dedupe), `utils/categories.ts` (inferExpenseCategory), `utils/sourceEventId.ts` (artefakt hash / import satır kimliği), `utils/subscriptions.ts` (ödeme-planına bağlı kart hareketini abonelikte ikinci kez saymaz) | `data/repositories/cardAliasesRepo.ts`, `data/repositories/smsLogRepo.ts` (`fetchUnrecognizedSmsLog`), `supabase/migrations/20260626120000_add_sms_log.sql`, `supabase/migrations/20260702120000_tolerant_sms_account_matching.sql` (hesap no toleranslı eşleşme), `supabase/migrations/20260802120000_sms_account_movement_use_occurred_at.sql` (occurred_at = gerçek SMS zamanı), `supabase/migrations/20260802140000_card_expense_source_event_id.sql` (kart retry idempotency), `supabase/migrations/20260802180000_sms_account_movement_idempotency.sql` (hesap retry idempotency + service-role-only RPC), `supabase/migrations/20260809200000_reconcile_sms_card_auto_payments.sql` (kart SMS'i ↔ otomatik ödeme planı çapraz-kaynak tekilleştirme), `supabase/tests/sms_card_payment_reconciliation.sql` | `supabase/functions/parse-sms`, `components/finance/CardAliasPanel.tsx`, `components/finance/SmsLogPanel.tsx` (`/veri-sagligi/islemler`) |
| **Otomasyon kapsamı (kaynak ölçümü)** | `utils/automationCoverage.ts` (+ test; `card_expenses.source`, note fallback) | `data/repositories/cardsRepo.ts` (`fetchExpenseSourceRows`), `supabase/migrations/20260727140000_add_card_expense_source.sql` | `components/finance/AutomationCoveragePanel.tsx` (`/veri-sagligi/islemler`) |
| **Harcanabilir tutar (tek sayı)** | `utils/safeToSpend.ts` (+ test; likit + kalan gelir − kalan yükümlülük − tampon − kasa rezervi). **KURAL:** `buildSafeToSpend`'i `reserved` OLMADAN çağırma — sayı ekrandan ekrana farklı çıkar; rezervi `hooks/useSafeToSpend.ts`'teki `useKasaReserved` verir. `utils/safeToSpend.guard.test.ts` bunu CI'da zorlar | `financeSnapshotRepo.ts`, `data/repositories/kasaBucketsRepo.ts` | `hooks/useSafeToSpend.ts` (tampon + kasa rezervi), `components/dashboard/SeritOverview.tsx` (Özet kahraman rakamı), `components/dashboard/SeritBufferRow.tsx` (tampon düzenleme), `pages/PurchaseDecisionPage.tsx`, `pages/PlanningPage.tsx` |
| **Şerit görsel dili (kartsız)** | `utils/dashboardMonthStrip.ts` (+ test; ay şeridi türevi), `utils/formatCurrency.ts` (`formatSeritParts`/`formatSeritAmount`, sembol sonda — `useBalancePrivacy` bunu kullanır) | — | `components/serit/*` (ortak parçalar: `ScreenHeader`/`HeroNumber`/`LineGroup`/`LineRow`/`Divider`/`BreakdownBar`/`TrendBars`/`Delta`/`tone.ts`; kart bileşeni burada değil `components/ui/card.tsx`te), `components/Layout.tsx` + `components/BottomNav.tsx` + `components/QuickActions.tsx` (kabuk `4e`, etiketli mobil işlem alanı), `components/HubNav.tsx` (2px safir sekme şeridi), `components/dashboard/Serit*.tsx`, `pages/AnalysisPage.hero.tsx`, `pages/CardsPage.hero.tsx`, `src/index.css` (`--page`/`--ink*`/`--line*`/`--shadow-card`/`--warning-fill`/`--color-viz-*` + `.serit-num`/`.serit-eyebrow`) |
| **Karar anı ("alsam mı")** | `utils/purchaseImpact.ts` (+ test; kartta ilk taksit sonraki ekstrede), `utils/cashFlowForecast.ts`, `utils/cardTimingChoice.ts` (+ test; kartlar arası kesim kıyas çipleri — hızlı harcama formu + karar ekranı) | `financeSnapshotRepo.ts` | `pages/PurchaseDecisionPage.tsx` (`/alsam-mi`, QuickActions planlama kısayolu) |
| **Rakam güven dili (kesin/tahmini/bayat)** | `utils/dataConfidence.ts` (+ test) | — | `components/ui/confidence-badge.tsx`, `pages/CardsPage.control.tsx`, `pages/CardsPage.list.tsx`, `components/finance/RatesBanner.tsx` |
| **Piyasa kuru / BIST** | `utils/marketRates.ts` | — | `supabase/functions/bist-quote` |
| **Hisse fiyatları (canlı + tarihsel)** | `hooks/useStockPrices.ts`, `lib/stockQuotesClient.ts` (`fetchStockPrices` son fiyat; `fetchStockHistory(symbols, range)` günlük kapanış serisi — sembol başına en geniş pencere 24 saat cache) | — | `pages/AssetsPage.tsx` (Hisse satırları), `pages/BorsaPage.tsx`, `supabase/functions/bist-quote` (`range` beyaz listesi 1mo…max → `history[symbol] = {t, c}` aynı Yahoo yanıtından; sembol çağrıları 4 işçiyle sınırlı, `historyVersion: 1`) |
| **Hisse işlem defteri / portföy performansı** | `utils/stockLedger.ts` (+test; ağırlıklı ortalama maliyet havuzu — satış o anki ortalamadan düşer ve farkı GERÇEKLEŞMİŞ K/Z yazar; fiyatsız açılış adette sayılır, maliyet tabanına girmez; `stockPeriodPerformance` NAKİT-AKIŞ DÜZELTİLMİŞ: kazanç = V1 − V0 − alımlar + satışlar, taban V0 + alımlar; `closeOnOrBefore`, `historyRangeFor`, `stockLedgerDrift` defter↔varlık adet farkı) | `supabase/migrations/20260908180000_stock_trades.sql` (tablo: symbol/kind buy-sell-opening/trade_date/quantity/unit_price nullable/fee/source; mevcut Hisse satırlarından `opening` backfill; `trade_asset_with_account` Hisse+miktarlı işlemde aynı transaction'da satır yazar, birim fiyat = nakit/adet), `20260908180500_restore_stock_trades.sql` (restore whitelist), `20260908180700_reset_stock_trades.sql` (reset kapsamı — FK set null olduğu için cascade yok), `supabase/tests/stock_trades.sql`. **assets Hisse satırı KANONİK pozisyon kalır** (hedef kaynağı, net değer, canlı senkron); defter tarihçedir, elle girilen satır nakit/varlığa dokunmaz; uyuşmazlık sayfada uyarı, otomatik düzeltme YOK | `pages/BorsaPage.tsx` (`/varliklar/borsa`: hero portföy değeri, baştan beri Delta, maliyet/gerçekleşmiş/gerçekleşmemiş, dönem seçici Baştan beri/1A/3A/Bu yıl/1Y/Özel, sembol satırları, CrudPage defter listesi + "Geçmiş işlem ekle"), `pages/AssetsPage.tradeModal.tsx` (satış önizlemesi artık RPC ile aynı oransal model) |
| **Fiş tarama (foto → kart harcaması)** | — | `lib/receiptParseClient.ts` | `supabase/functions/parse-receipt`, `pages/CardsPage.expense.tsx` (Hızlı harcama fiş yükleme) |
| **AI finans asistanı (sohbet)** | `utils/aiContext.ts` (+test; snapshot → kompakt Türkçe özet ≤16k, öncelik sıralı ~24 bölüm: pozisyon, bu/gelecek ay, güvenle-harcanabilir, kartlar+mutabakat tazeliği, limit grupları, taksit takvimi, ekstre geçmişi, krediler+bitiş, abonelik radarı, hedefler+ETA, net değer trendi, kasa/araç/bağlam/alsam-mı, trend, son hareketler; türetme HEP ekranların util'ine delege; kur/kova/tampon gibi yan girdi verilmeden çözülemeyen değer rakamsız düşer, liste kesikleri "… ve N daha" ile söylenir), `app/useAiChat.ts` (gönderim/retry sözleşmesi: yanıt düşerse user mesajı DB'de kalır, retry text'siz; onChunk canlı metni taşır) | `data/repositories/aiChatRepo.ts` (tek akış, thread yok), `lib/aiChatClient.ts` (STREAMING: invoke değil aynı-origin ham fetch + SSE; `{text}/{done}/{error}` sözleşmesi, done'suz biten akış = hata, kısmi metin kaydedilmez), `supabase/migrations/20260829100000_ai_chat_messages.sql` (own-row RLS, UPDATE yok, backup kapsamı DIŞI) | `pages/AssistantPage.tsx` (`/analiz/asistan`; Şerit transkript, balonsuz, canlı büyüyen yanıt bloğu), `supabase/functions/ai-chat` (Gemini Flash `streamGenerateContent` SSE proxy'si; verify_jwt varsayılan true, DB'ye dokunmaz, `GEMINI_API_KEY` paylaşık) |
| **Genel ekstre parse fallback (bilinmeyen banka PDF'i)** | `utils/denizBankStatementParser.ts`, `utils/yapiKrediStatementParser.ts` (önce yerel parser'lar) | `lib/statementParseClient.ts` | `supabase/functions/parse-statement`, `components/finance/StatementImportModal.tsx` |
| **Pull-to-refresh** | `hooks/usePullToRefresh.ts` | — | `components/PullToRefresh.tsx` (Layout `main` sarmalayıcısı) |
| **Kısmi ekstre ödemesi (kalan türetimi)** | `utils/cardStatementPayments.ts` (kalan = arşiv − ödemeler; SQL ikizi `private.statement_remaining_amount`) | `data/repositories/cardsRepo.ts` (`fetchStatementPayments`), `supabase/migrations/20260812110000_partial_statement_payments.sql`, `supabase/tests/partial_statement_payment.sql` | `pages/CardsPage.statements.tsx`, `pages/CardsPage.hero.tsx`, `utils/cardControlCenter.ts`, `utils/obligations.ts` |
| **Modal/popover erişilebilirlik sözleşmesi** | `components/ui/use-dialog-a11y.ts` (odak içeri → Tab hapsi → Escape → odağı tetikleyiciye geri ver) | — | `components/SimpleModal.tsx`, `components/ui/confirm-dialog.tsx`, `components/QuickActions.tsx`, `components/Layout.tsx`, iki import modalı |
| **Sorgu hatası yüzeyi** | `components/ui/query-error.tsx` (`role="alert"` + "Tekrar dene") | — | `pages/AnalysisPage.tsx`, `pages/AnalysisDetailPage.tsx`, `pages/PlanningPage.tsx`, `pages/PurchaseDecisionPage.tsx`, `pages/AssetsPage.tsx` |
| **Şema / tip / RPC kontratı** | — | `src/types/database.ts` | — |
| **Migration / trigger** | `utils/financeSummary.ts` (saf TS ikizleri) | `supabase/migrations/*` | — |

Sık dokunulan, UI+iş kuralı karışık dosyalar: `DashboardPage.tsx`, `CardsPage.tsx`,
`DataHealthPage.tsx`, `financeSummary.ts` — değişiklikte dashboard + veri sağlığı
yan etkisini kontrol et.

## Kart döngüsü (2026-09-06)
- Saf hesap: src/utils/cardPaymentCycle.ts (+ test): ekstre için ortak nakit tahsisi, sonraki kesim ve ek harcama senaryosu. Panel: src/components/dashboard/CardPaymentCyclePanel.tsx, DashboardPage üzerinden.
- Vade sunumu: src/utils/dashboardUpcoming.ts içindeki groupDashboardInstallments yalnız aksiyonsuz kart taksitlerini kart + tarih bazında gruplar.
- Ürün/varsayım sözleşmesi: docs/CARD_PAYMENT_CYCLE_PROPOSAL.md (uygulandı).

## Hesap/kart ayrımı (2026-09-07)
- `CardsPage.sections.tsx`: iki büyük seçim alanı; `section=kartlar` yalnız kredi kartları, `section=hesaplar` banka hesapları + nakit cüzdanları. `CardsPage.hero.tsx` bölüm toplamını gösterir.
- `CrudPage.tsx` listFilter yalnız sunumu daraltır; transfer/ödeme helper verisi tam kalır. `PlanningHub.tsx` diğer araçları katlar; `QuickActions.tsx` sabit menüdür.

## Denetim düzeltmesi girişleri (2026-09-15)

- Kirli form/gezinme ve güncelleme: src/lib/navigationSafety.ts, src/lib/serviceWorkerRegistration.ts. Giriş paketi dinamik yükler.
- Kullanıcıya teknik hata sızdırma: src/utils/userMessage.ts; src/data/result.ts ortak dönüşümü.
- SMS kart sahibi çözümleme ve gelecek hisse tarihi: supabase/migrations/20260912090000_audit_sms_lookup_and_stock_date.sql; SQL regresyonu supabase/tests/audit_sms_and_stock.sql.

| Tam sayfalı tablo okuma | `src/data/repositories/readAllRows.ts` |
