# Data Health Architecture Note

Kredilerde özet tutarı ödenmemiş taksitlerle doğrulanır. Faiz dahil geri ödemenin anaparayı aşması olağandır. [Kredi kuralları](FINANCE_RULES.md#loans)


[Ajan akışı](DEVELOPMENT_AGENT.md) yalnız ayrı işaretli sabit GitHub şablonunda, depo sahibinin yeni kayıt açması ve sunucu ayarlarının etkin olmasıyla çalışabilir. Uygulamanın kendisi GitHub yazma yetkisi veya API anahtarı taşımaz.

## Tutar gizliliği, bildirim ve sürüm geçişi

Gizli modda provizyon, ödeme ve veri kontrolü başlıkları, erişilebilir adlar ve
toplu onarım önizlemeleri metin içindeki TL tutarlarını da maskeler. Kayıtlar ve
düzenleme alanları özgün değerlerini korur. Dışa aktarılan JSON dosyası maskesizdir.

Web Push, ekran tercihinden bağımsız olarak tüm cihazlara genel metin gönderir.
Adlar, tutarlar, işlem açıklamaları ve kategori ayrıntıları bildirime yazılmaz.
Tür, zamanlama, hedef ve tekilleştirme korunur. Önceki sürümden kuyrukta kalan
bildirimlerin başlık ve gövdesi cihazda da genel bir metinle değiştirilir.
Bekleyen faturanın tahmini sıfırsa Bugün, Planım ve Ödemeler “Tutar bekleniyor”
gösterir. Pozitif tahminde “Yaklaşık” ifadesi bulunur.

İlk kurulumda bağlantı kesilirse henüz hazır olmayan uygulama kabuğu yerine
yeniden deneme bağlantısı görünür. İlk sahiplenme sayfayı yenilemez. Aynı
sekmede sonraki sürüm değişimi temiz sayfayı bir kez yeniler. Açık taslakta
kullanıcı kaydedene veya değişikliklerden vazgeçene kadar yenileme bekler.

## Finansal kontrol ve geliştirme merkezleri

Yeni arayüzde Bugün ekranındaki zil `/?bolum=bildirim` sayfasını açar. Finansal kontrol mevcut işlem takibindeki açık kayıtları öncelik sırasıyla dörderli ilk görünümde sunar. Durum kayıtları işlem takibiyle ortaktır. Erteleme takip okumasından itibaren bir gündür. Yeni kanıt incelemeyi açabilir. Eksik veri için uyarı gösterilir.

Geliştirme ilk açıldığında yedi günlük kullanım özeti ve en son 100 istemci hatasının yalnız fingerprint ve source alanları sorgulanır. Tekrarlanan hata sayısı tarayıcıda hesaplanır. İki veya daha çok aynı tür açık inceleme (kategori, taksit veya kopya), aynı hata izi, SMS hatası veya başarısız işlem denemesi öneri üretir. Bir akışın en az üç kez ve açılışların en az yarısında gönderilmeden kapanması da öneri üretir. Bunlar kural tabanlı işaretlerdir. Kullanım sayıları haftalık, açık incelemeler mevcut duruma aittir.

Taslaklar açık kaydetme eylemiyle tarayıcıda kullanıcıya ayrılmış denge.ideas.v1 anahtarında şifresiz tutulur. Tarayıcı verisi silinirse kaybolur. Sekmeler arası eski listeyle yazma engellenir. Özel bilgi girilmemelidir. Kullanıcı isterse düzenlenmiş metni panoya kopyalar. GitHub herkese açık olduğu için bağlantı yalnız konu listesindeki sabit başlık ve metinden üretilir. Ham hata, SMS, ölçüm değerleri ve kullanıcı notları URL’ye girmez. Bağlantı kayıt formunu açar. Standart şablon otomatik görev veya yayın başlatmaz.

## Finansal güvenilirlik

İşlem takibinde ekstre satırları ve otomasyon geçmişi ilk açılışa kadar hesaplanmaz. Finans özeti, yabancı para SMS’leri ve takip okuması değişmedikçe inceleme listesi yeniden oluşturulmaz. Ekstre satırları kart ve arşiv kimliğiyle gruplanır. Tek çekim kesinleşmiş satırlar ve o arşive bağlı taksitler toplanır. Banka tutarı yoksa ekstre borcu referans alınır. Devir, iade, masraf ve okuma penceresi fark yaratabilir. Bu ekran yeni PDF okumaz. Geçmiş son 30 içe aktarılan veya otomatik kart hareketini ve SMS hatalarını birlikte gösterir.

Son üç tam ayda aynı kart ve iş yerinde ayda bir kesinleşmiş alışveriş aranır. Gün aralığı en çok üç, en yüksek tutar en düşüğün en fazla %110’u olmalıdır. Olağan son gün üzerinden üç gün geçince eksik hareket, önceki en yüksek tutarın %25 üzerinde veya eşit artışta zam uyarısı üretilir. Gelecek taksitler iptal, iade, ödeme işareti, sıra ve plan sayısıyla karşılaştırılır. Bulgular otomatik düzeltme yapmaz.

Veri Sağlığı açıkken son beş desteklenen düzeltme en yeniden başlanarak geri alınabilir. Varlık silmeden önce indirilen JSON şifresizdir. Seçilen tüm kimliklerin geri yüklenebilir listede olduğu kontrol edilir. Yükleme tam yedek kapsamını değiştirir. Silme işlemi yedeği kendiliğinden yüklemez.

Çevrimdışı kayıt için sayfa önceden yüklenmiş olmalıdır. sessionStorage kuyruğu kullanıcı kimliğiyle ayrılır ve sekme kapanınca kaybolabilir. Ağ dönüşünde oturum kontrol edilir. İlk başarısızlıkta sıra durur. Aynı kimlikle tekrar gönderilebilir veya sunucu hareketleri kontrol edildikten sonra ilk kayıt sıradan çıkarılabilir.

## İşlem takibi ve aylık kontrol

Son 90 gündeki farklı kaynaklı kart kayıtlarında aynı gün, iş yeri ve kuruş tutarı incelemeye sunulur. Açık banka farkı uygulama eksi banka yönünde, karşılaştırmadan önceki yedi günün hesap giriş ve çıkışlarıyla karşılaştırılır. Aynı oluşturma ve işlem anındaki tekil eş tutarlı çıkış ile başka hesaba giriş veya kart borcu düşüşü olası aktarım ya da ödeme olarak gösterilir. İade eşleştirmesi kullanıcı onayı ister.

Kategori önerisinde üç farklı günde tutarlı seçim aranır. İptal ve Diğer göz ardı edilir. Form hafızası son 400 satırı, takip ekranı finans özetindeki kayıtları kullanır.

İşlem takibi açılınca İstanbul tarihine göre bir önceki ayın kesinleşmiş kart alışverişleri toplanır. Taksitli alışveriş tam tutarıyla sayılır. Devir ve iptal kapsam dışıdır, provizyon ayrı sayılır. Onay mevcut activity_reviews tablosunda weekly:month:YYYY-MM anahtarıyla tutulur. Geç gelen veya değişen kayıtlar özeti yeniden açar. Kontrol muhasebe dönemini kilitlemez.

Kart SMS’i alınırken kart sorgusu ağ hatası, dört saniyelik zaman aşımı veya 502/503/504 yanıtında 250 ms sonra bir kez tekrarlanır. Finansal yazma isteği otomatik tekrarlanmaz.

## Otomasyon sağlığı

Kontrol listesi son 50 SMS kaydının zaman, sonuç ve tür alanlarını sorgular. Üç ardışık hata veya son kaydın öncesindeki 14 gün içinde en az dört farklı Türkiye gününde başarı görülmüşken yedi günlük sessizlik dikkat çeker. Sessizlik olası bir belirtidir. SMS ulaşmaması tek başına arıza kanıtı değildir. Kontrol ekran açıldığında yapılır. Dövizli SMS kurtarma sorgusu bağımsızdır.

İşlem takibindeki SMS bağlantısı kimliğiyle tek kaydı açar. Tüm geçmişe dönülünce son 50 kayıt görünür. Yenileme yalnız sorguyu tekrarlar.

## İlk altı tur için mevcut altyapı

- Kimlik ve mükerrer kontrolü için `sourceEventId.ts`, `transactionFingerprint.ts` ve kart SMS teslim kaydı kullanılıyor. Yeni işleme denemesi orijinal kaynak kimliğini korumalı.
- `activityTracking.ts` içindeki `balanceExplanations` son kontrol ile güncel bakiye arasındaki açıklanamayan farkı hesaplıyor. Aynı modülde iade adayları ve haftalık inceleme mevcut.
- Kart ödemesi eşleşmeleri `paymentMatching.ts` ile veritabanı işlevlerinde, kategori hafızası `categories.ts` içinde. Kişisel kural önerileri bu kanıtlarla sınanmalı.
- Aylık özet `monthlySummary.ts` içinde. Kalıcı ay kapanışı için sonradan eklenen geçmiş kayıtların nasıl tespit edileceği ayrıca belirlenmeli.

Bugünün odağı aynı plana ait görünen taksit numaralarının arasında boşluk, tekrar veya geçersiz numara varsa inceleme önerir. Devir öncesi görünmeyen taksitler uyarıya yol açmaz. Ekstre önizlemesinde tekil iş yeri, tarih, tutar ve taksit adedi eşleşmesi yalnız Diğer kategorisini tamamlar. Öneri taslakta geri alınabilir.

Ekstre ön kontrolü dosya yüklenince çalışır. Aynı karttaki benzer satırlar inceleme için işaretlenir. Kesim bakiyesi ve iadeler düşüldükten sonraki dönem hareketleri ayrı gösterilir. PDF özeti eksikse kontrol sonucu bilinmiyor olarak kalır. Taksit panelinde eksik veya tekrarlı sıra numaraları için yerinde uyarı gösterilir.

## Güncel görünüm · Aralık 2026

Açık bulgu sayısı yükleme ve okuma hatasından ayrı gösterilir. İnceleme
ve düzeltme bekleyen kayıtlar tanı ayrıntılarından önce listelenir.
Kullanıcının daha önce inceleyip gizlediği kayıtlar ilgili filtreden açılır.
Bankayla karşılaştırma ve tanı sayıları kendi bağlamıyla gösterilir.
Bakım JSON yedek alma, JSON ile geri yükleme ve CSV dışa aktarma için
ayrı eylemler gösterir. Sıfırlama kendi alanında doğrulanır. Kullanım
dönem karşılaştırması ve ayrıntılı sayaçları ayrı ekranda açar.
[Arayüz mimarisi](UI_ARCHITECTURE.md)

28 Kasım: işlem bazındaki kalıcı inceleme kuyruğu ve haftalık kontrol
Hesaplar'da `?tracking=1` ile açılır. **Çözüldü** yalnız takip durumudur;
veri sağlığı onarımının veya banka karşılaştırmasının yerine geçmez.
`activity_reviews` ve `refund_tracking` JSON yedek/reset/restore kapsamındadır.
Checkpoint restore edilmez; eski ledger'a bağlı iadeler yeniden incelemeye
açılır. Sözleşme ve kabul: `docs/ACTIVITY_TRACKING.md`.

26 Ekim: gerçek bulgu kartları rutin banka doğrulamasından önce gelir.
Her hesapta durum görünür; karşılaştırma giriş formu seçilerek açılır.
Bakım yedek/geri yükleme ile başlar; bildirimler ve otomasyon/teşhis ayrı
`DeferredDetails` bölümleridir. Sıfırlama en alttaki ayrı bölümdedir; mevcut
onay/yedek koşulları değişmez. Teşhis E2E'si bölümü açarak aynı kaydı inceler.


The hero count represents data-integrity findings only. Routine real-bank
balance/debt verification is a separate section headed “Rutin banka
doğrulaması”; a clean integrity result must not imply that every bank account
was recently verified. `LiveReconciliationPanel` is canonical on this route;
other screens may show status and deep-link here, but must not duplicate its
manual amount-entry form.

Bakım istemci teşhisi eki: `ClientErrorsPanel` finansal bulgulardan ayrı kalır;
JS/React/Promise/kaynak/CSP/ağ olaylarının mevcut hata izi, tarayıcı ve yeni
teknik bağlamını açar, JSON raporunu kopyalar. Eski kayıtlar korunur. Taşıma,
RLS, mahremiyet, sınırlar ve özel build haritaları sözleşmesi:
`docs/CLIENT_ERROR_DIAGNOSTICS.md`. Finansal onarım/ledger hesabı değişmez.

Test/import eki: boş `HealthData` nesnesi `DataHealth.logic.ts` içindedir.
`DataHealth.actions.ts` mevcut `emptyData` export'unu yeniden sunar; UI aynı
nesneyi kullanır. Saf logic testi doğrudan logic'ten alır ve yalnız fixture
için repository/Supabase istemcisini yüklemez. Bulgu/onarım/RPC kuralları değişmez.

Dil sözlüğü eki: kullanıcı metinlerinde işlem/karşılaştırma dili vardır;
teknik aksiyon/çekmece/manuel uzlaştırma ifadeleri sadeleştirilmiştir.
Ödeme kaydet düğmesi aynı kanonik formu açar. Resolution mode/primaryAction,
toplu düzeltme uygunluğu, önizleme/guard ve geri alma kuralları değişmedi.

This note maps `/veri-sagligi` (`DataHealthPage`). Treat this route as an
operational repair surface, not a debug page: fixes can modify real finance
data.

## Responsibility

Doğrulanmış ekstreyle eşleşen dönem içi SMS ödemesi için mükerrer iptal
önerilmez. Aynı kontrol `utils/statementExpenseDuplicates.ts` üzerinden takvim
kategori toplamında PDF satırını seçer. Ekstrede devamı bulunan ödenmiş eski
planlar için eksik taksit kontrolü, [kart borcu kurallarındaki](CARD_DEBT_TRANSITIONS.md#data-health-expectations)
eşleşme kanıtlarını kullanır. Belirsiz adaylar incelemede kalır.

`src/pages/DataHealthPage.tsx` owns route orchestration:

- load all data-health rows from the repository
- derive visible issues through pure logic
- coordinate fix, fix-all, undo, export, restore, reset, and guided payment UI
  state
- render panels and modals from `DataHealthPage.components.tsx`

It should not contain new invariant formulas or direct Supabase calls. Keep
issue detection in `DataHealth.logic.ts` and writes in
`DataHealthPage.actions.ts` or repository/service wrappers.

## Module Map

- `DataHealthPage.tsx`: orchestration, local UI state, loading, messages,
  modal wiring, and legacy browser-dismissal migration
- `DataHealth.logic.ts`: thin pure issue orchestrator, issue/view-model and undo
  types, empty data shape, and shared date helpers
- `DataHealth.checks.ts`: domain-specific pure issue detection, including card
  scheduled-debt gap and partial-overlap checks
- `DataHealthPage.actions.ts`: primary-action authorization, safe-repair RPC
  execution, guarded technical writes, and undo capture where available
- `DataHealth.resolution.ts`: exhaustive policy for every issue kind; assigns
  automatic, guarded, guided-domain, manual-reconciliation, or informational
  resolution and its primary action
- `DataHealthPage.components.tsx`: issue cards, stats, and confirmation modals
- `DataHealthCardExpenseReview.tsx`: concrete duplicate comparison and missing
  description/category editor for the exact `payload.ids` candidates
- `src/hooks/useFinancePaymentDrawer.ts` and
  `src/components/finance/FinancePaymentDrawer.tsx`: guided payment actions for
  issues such as overdue open card statements
- `src/data/repositories/dataHealthRepo.ts`: immutable-PK keyset table reads,
  optimistic singleton writes, account-wide issue acknowledgements, and reset RPC
- `src/services/dataHealthRepairs.ts`: typed client for the transactional safe
  repair RPC and its persistent receipt
- `src/utils/backup.ts`: JSON backup parsing, export payloads, and restore flow
- `src/utils/transactionFingerprint.ts`: deterministic transaction description
  normalization, card-expense fingerprint fallback, and duplicate-candidate
  similarity scoring
- ledger utilities: `src/utils/cardLedger.ts`, `src/utils/accountLedger.ts`,
  `src/utils/financeSummary.ts`

## Issue Lifecycle

The normal flow is:

1. `fetchDataHealthRows()` loads every row with keyset pagination. Separate REST
   pages are not one transaction snapshot; concurrent inserts/deletes may change
   membership, but offset boundary shifts cannot skip/duplicate remaining rows.
2. `buildIssues(data)` derives deterministic `HealthIssue` objects.
3. `resolveHealthIssue(issue)` assigns one explicit resolution mode and primary
   action. Every emitted issue has either a real fix/payment/review action and a
   route to its owning area; legacy `fixable` alone never exposes a write button.
4. `HealthIssueCard` presents the issue, source of truth, preview, and action.
5. Guided actions that are normal domain operations (for example paying an
   overdue open statement) should open the shared domain drawer instead of
   inventing a Data Health-only write path.
6. Ambiguous issues expose a concrete owner/reconciliation action. Duplicate
   candidates can be compared in place and a user-confirmed duplicate is
   reversed through `cancel_card_expense`; flagged metadata rows are edited by
   exact ID through a non-financial guarded RPC.
7. Bulk repair submits only deterministic card/account projections and the card
   split clamp to `apply_data_health_safe_repairs`. The server validates the
   entire optimistic snapshot under locks before any mutation and returns an
   immutable run/step receipt. `loanTotals` uses the same RPC as an individual
   one-item loan-domain plan but is deliberately not bulk-eligible, so card and
   loan lock domains are never mixed.
8. `data_health_repair_runs` binds the canonical request to its idempotency key;
   `data_health_repair_steps` stores per-target before/after results. Authenticated
   clients can read only their own receipts and cannot mutate either table.
9. “Bu doğru, kapat” stores the exact issue ID in
   `data_health_issue_acknowledgements`. The acknowledgement is user-scoped,
   reversible, and shared by every signed-in device; it never changes finance
   rows. Legacy `datahealth:dismissed` browser IDs are migrated once through the
   same auth-bound RPC and then removed from localStorage.
10. `loadData()` refreshes the page after every write or failure.

Do not add a write action without a source of truth, stale-data guard, and an
explicit resolution policy. If a finding can only be resolved with bank/user
truth, keep it guided/manual and provide the exact next action instead of
inventing a value.

For credit-card scheduled-debt overlap, the guided bank-truth action uses the
total remaining card burden including future installments. The reconciliation
RPC preserves visible buckets and repairs legacy paid-statement allocation only
when all eligible historical children exactly close one archive gap; otherwise
the finding stays manual and no movement is guessed.

## Invariant Ownership

Use existing source-of-truth helpers before adding new checks:

- card debt and card ledger drift:
  `src/utils/cardLedger.ts` and `src/utils/financeSummary.ts`
- scheduled installment composition:
  `cardDebtBreakdown()` distinguishes a wholly missing scheduled-debt gap from a
  partial scheduled overlap; neither identifies a replacement debt without bank
  truth
- account balance drift:
  `src/utils/accountLedger.ts`
- loan summary drift:
  `projectLoanSummary` in `src/utils/financeSummary.ts`
- card-expense duplicate signals:
  `src/utils/transactionFingerprint.ts` and the database-generated
  `card_expenses.transaction_fingerprint`; explicit different installment
  numbers (`1.Tk`/`2.Tk`) and charge components (`anapara`/`faiz`/`BSMV`/`KKDF`)
  prove distinct bank rows and are excluded from loose duplicate candidates
- DenizBank purchase-installment suffixes (`Peş. Taksit N.Tk` with an optional
  principal/interest/tax component) are excluded only from description similarity.
  They do not establish merchant similarity; normalized descriptions and stored
  transaction fingerprints retain these markers. Loose findings include only
  rows participating in a pair that meets the similarity threshold or has a
  blank description, after distinct-installment/component and PDF-occurrence
  exclusions. One qualifying pair cannot pull unrelated same-day/amount rows
  into the finding. The same candidate set does not receive both exact and loose
  findings. Detection performs no financial writes
- equal PDF rows with distinct occurrence indices under the same artifact and
  row-signature hashes are separate source rows, not an import retry. Suppress
  their duplicate signal only for `statement_import`, the same card/user/date/
  amount/normalized description, and one existing own-card/own-user open or paid
  statement archive. Missing/invalid source IDs, repeated occurrence indices,
  different artifacts/archives, unknown sources and external extra copies stay
  candidates. Never deduplicate the rows or change their financial effect
- authoritative PDF carryover plans may omit every historical installment row;
  `card_expenses.note` records how many installments were completed before the
  open plan, so Data Health expects only the current/future suffix rather than
  reporting intentional history as missing
- a later `posted`/`paid` installment (or archive/current-settlement evidence)
  proves the preceding sequential installments are historical; missing rows at
  or before that proven prefix are not recreated or reported, while gaps after
  the last proven installment remain findings
- successive statement imports can retain historical parents while creating a
  separate continuation parent. Data Health checks the open suffix only on the
  latest unambiguous matching plan: same user/card, exact normalized description
  excluding only `N.Tk` (charge components retained), original bank installment
  count and original base date. A legacy manual parent may number the remaining
  suffix from one: the description's bank number minus the note's local current
  number maps its local rows/count/date back to the bank plan. Non-manual source
  or non-null note conflicts do not permit this legacy interpretation. For a
  renumbered paid legacy row dated after its own paid archive's cut, the narrowly
  bounded previous-month date is used only as matching evidence; stored dates
  stay untouched. Duplicate bank progress levels remain ambiguous. The latest
  current row needs posted/paid or allocation evidence and its own parent amount;
  predecessors must contain only historical rows through the latest observed
  bank sequence. Monthly amounts match exactly in kurus, except a one-kurus
  difference when the final bank installment is observed, or explicitly marked
  `Taksit. Nakit` principal/interest/tax components whose amounts vary by month.
  Current-plan gaps and other structural findings remain visible. This is a
  read-only detection rule: billing progression never writes a payment status,
  card balance, ledger event, or synthetic history
- a legacy aggregate card payment can leave exact pre-cycle posted excess; the
  canonical full-current `pay_card_debt` action may attach it to a source-less
  historical repair settlement only on exact total proof, without a second cash
  movement. Data Health must not guess a subset when that proof fails
- overdue open card statements:
  `card_statement_archives.status`, `due_date`, and the existing
  `pay_card_statement` shared payment path
- legacy/passive statement statuses:
  runtime `card_statement_archives.status` values outside `open`/`paid` are
  reported for manual reconciliation; marking one paid is a bank/card payment
  transition and must not be a direct Data Health row update
- savings goal comparisons:
  `src/utils/savingsGoal.ts`
- money comparison and rounding:
  `src/utils/money.ts`

Data-health checks should report disagreement with those sources; they should
not create parallel formulas in page code.

## Write Safety

Every fix should be narrow and explainable:

- capture only the fields touched by a guarded singleton update and bind session
  undo to the exact post-fix `updated_at`; if the row changes afterward, abort
  undo rather than overwriting a newer domain edit. Deterministic RPC
  recomputations rely on their immutable server receipt instead of session undo
- update only the affected table and IDs
- use repository helpers for direct table writes
- use service/RPC helpers for ledger recomputation
- authenticated clients have no direct INSERT grant/policy on `card_ledger` or
  `account_ledger`; authority events remain trigger/correction-RPC owned
- safe-repair plans contain 1..100 entries, are duplicate-free, bound to their
  idempotency key, single-domain, user-serialized against full reset, and
  all-or-none on a stale target. The UI previews only the first 100 repairs as
  one atomic transaction and explicitly leaves any remainder for a fresh next
  preview; it never silently truncates a submitted preview
- never write aggregate card debt from scheduled-debt gap/overlap or installment
  overflow warnings; those issues are intentionally non-fixable
- never auto-rewrite installment structure through REST. Amount/count/date/
  posted-state and missing-row findings navigate to the canonical card-plan edit
  flow, which owns parent/sibling locks and rebuild rules. Historical or allocated
  plans remain manual reconciliation.
- never directly mutate a statement archive's financial/lifecycle fields or
  delete archived rows; canonical payment/reset RPCs carry narrow user/card/
  statement-bound contexts that database triggers validate
- never continue a bulk repair after a conflict; the server rolls back the whole
  submitted domain plan and records the conflict receipt
- reload data after success or failure

Avoid hiding schema/RPC drift. If a missing migration makes a fix impossible,
surface the error clearly rather than silently skipping a broken invariant.

JSON backup restores user-owned finance/support rows including card aliases,
dismissed upcoming items, Data Health issue acknowledgements, push subscriptions,
wishlist items, cash buckets, and notification preferences. Export reads use
immutable-PK keysets. Acknowledgements are replayed through their auth-bound RPC,
not by granting direct table writes. Append-only
`card_ledger` / `account_ledger`, `data_health_repair_runs` /
`data_health_repair_steps`, user-owned notification/SMS logs, and immutable
`card_current_settlements` are export-only;
restoring cards creates honest opening events instead of replaying history.
Settlement-linked children that cannot be
safe without their parent are conservatively omitted/normalized in both v2 and
legacy Data Health v1 backup parsing. Unowned `sms_log`
diagnostics remain service-role-only and never enter a user's backup.

Restore parsing rejects non-array tables, non-object/keyless rows, and duplicate
row keys before anything runs. Replay itself is now one server transaction:
`restore_user_finance_data_tx` (migration `20260826090000`) performs reset +
parent-first insert + cross-parent ownership assertion atomically, so a failed
restore changes nothing. `src/utils/backup.ts` requires the transactional RPC.
If the RPC is unavailable the client stops before reset. If the response was lost,
the operation may already have committed. Verify the receipt with the same backup
file and operation identity. The client never replays individual REST writes.
`reset_user_finance_data()` itself is one auth.uid-bound
transaction and clears repair receipts, newly added support rows, and owner
operation logs so restored IDs cannot inherit stale repair keys or
notification-dedupe state.
Current-settlement markers are normalized away because their immutable parent is
export-only. Historical archive markers are retained and same-user/same-card RLS
validated during replay; the transactional RPC's final assertion additionally
proves every restored child references the restoring user's own parent.
The lower-level clean-import reset deletes only non-paid/open working scope and
fails before mutation when immutable current-settlement or paid-statement
installment history would require reconstructing a historical plan.

## Verification

For data-health changes, usually run:

```bash
npm exec -- vitest run src/pages/DataHealth.logic.test.ts src/utils/cardLedger.test.ts src/utils/accountLedger.test.ts src/utils/financeSummary.test.ts
npm run db:test:data-health-safe-repairs
npm run lint
npm run test:unit
npm run build
```

For repository, RPC, RLS, or migration changes, also run local Supabase reset,
lint, and RLS audit checks when available.
