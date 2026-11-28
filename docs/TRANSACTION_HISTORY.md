# Transaction History Side Effects

28 Kasım: işlem inceleme, son görülen okuma, haftalık kontrol ve iade takibi
history/ledger yazmaz. İade onayı mevcut ledger olayını yalnız takibe bağlar;
yeni para/harcama/ödeme oluşturmaz. `PaymentContextSummary` son kaynak kaydını
bilgi amaçlı okur. Sözleşme: `docs/ACTIVITY_TRACKING.md`.

Kişisel borç/alacak çekmecesinde **Hesap bakiyesine işle** kutusu boşken
`settle_personal_debt` yalnız kişisel kaydı ve `debt` geçmiş olayını yazar;
hesap kimliği null olabilir; hesap seçimi gizlenir. Hesap bakiyeleri ve
hesap ledger'ı değişmez. Kutu varsayılan boştur. Hesapsız kaydın notunda
ödeme/tahsilat yönü korunur; banka hesabı adı uydurulmaz.
İşaretlenirse mevcut RPC hesabı da ödeme/tahsilat yönünde günceller.
Çekmeceden yeni SMS eşlemesi başlatılmaz. Önceki sürümün belirsiz SMS
bağlantıları aynı hareket ve ödeme makbuzuyla tamamlanabilir; kaynak
hareket ve hesap ledger'ı bu tekrarda değişmez.

8 Kasım: classify_account_income mevcut gerçek transfer türü para girişine
bağlanır. Maaş/transfer/diğer etiketleri yeni history/bakiye yazmaz. TL alacak
eşlemesi tek debt olayı yazar; tarihi kaynak hareket tarihidir ve source_event_id
`income-match:<movement_id>` olur. Makbuz account_income_labels'tadır; eski
history/ledger değişmez. Bakım tamamlama history yazmaz.
Kaynak: `docs/LINKED_FINANCE_WORKFLOWS.md`.

7 Kasım dövizli kart SMS'i: kuyruk kaydı `transaction_history` veya ledger
yazmaz. Kesin TL tamamlanınca mevcut `add_card_expense` provizyon yolu,
ödeme eşleme ve taksit niyeti kuralları çalışır; makbuz aynı transaction'dadır.
Kaynak kimliği ve satır kilidi aynı TL ile retry'ı no-op yapar. Eski hata
SMS'lerini kurtarmak yalnız inceleme kaydı üretir; günlük geçmişi değişmez.
Sözleşme: `docs/FOREIGN_CARD_SMS.md`.

Last reviewed: 2026-11-07

7 Kasım 2026: Yapı Kredi B016 gelen FAST/HAVALE/EFT formatı `parse-sms`
tarafından tanınır. `record_sms_account_movement` mevcut `transfer` geçmiş
satırını gerçek işlem tutarı ve `+03:00` SMS saatiyle yazar; metindeki güncel
bakiye ikinci hareket veya bakiye düzeltmesi değildir. Maskeli hesap yalnız
Yapı Kredi banka hesapları arasında tek adaya çözülür (cash hariç); maskeli
gönderici adı kişisel borç/alacak kapatmaz. Retry aynı `source_event_id` ile
bakiye/ledger/history yazımını yinelemez. Eski mesajlar otomatik replay edilmez.
Regresyon: `supabase/tests/yapikredi_masked_sms_account.sql`,
`tests/edge/parseSms.test.ts`; kural: `docs/FINANCE_RULES.md`.

This document is the source of truth for `transaction_history` side effects. Read
it before changing a finance mutation, RPC wrapper, payment drawer action, or
dashboard history display.

## Role

`transaction_history` is the user-facing activity feed. It is not the accounting
source of truth for balances or card debt:

- Card debt invariants come from `card_ledger`, card fields, statement archives,
  and card-installment state.
- Bank-account balance invariants come from `account_ledger` and `cards.current_balance`.
- `transaction_history` summarizes completed user-visible finance events for
  dashboard history, analysis grouping, price-increase radar, backup/restore, and
  audit context.

## Standard Contract

For new finance mutations, use these rules unless a domain document says
otherwise:

- Write history in the same database transaction as the state change. Do not
  update balances in one client call and insert history in a second client call.
- Public RPCs own the history insert. Internal helpers such as
  `private.debit_bank_account` and `private.credit_bank_account` must stay
  history-free.
- Write at most one history row per completed user action unless the user action
  clearly creates multiple independent events.
- Use positive TL `amount` values. Direction belongs in `type`, `title`, and
  `note`, not in a negative amount.
- Set `source_table` and `source_id` to the primary domain row the user acted on.
  For account-only movements, use the source bank-card row.
- Keep `title` short and user-readable. Put source account, due date, recurrence,
  or statement linkage details in `note`.
- Repairs that merely recompute from ledger projection should not add history;
  the ledger tables are the audit source for those corrections.

### Read-side direction

Because `amount` is a positive magnitude, activity consumers must derive visual
direction from event semantics: payments and loan installments are outflows;
manual account movement titles distinguish inflow/outflow; account-to-account
transfers and statement cutting are neutral; debt notes distinguish collection
from payment; asset titles distinguish buy from sell. Never infer direction from
the sign of `transaction_history.amount`. “Payment undone” audit rows are neutral
because the current undo flows explicitly do not refund cash automatically.

## Type Mapping

| Type | Use For |
| --- | --- |
| `payment` | Planned payments, card statement payments, manual card debt payments |
| `transfer` | Manual bank-account inflow/outflow and bank-to-bank transfer |
| `loan` | Loan installment payment |
| `debt` | Personal debt settlement or receivable collection |
| `card` | Card expense/provision/statement/carryover lifecycle events |
| `asset` | Asset buy/sell actions backed by a selected bank account; manual value updates via `update_asset_value` (amount = absolute value change, direction in title, contribution/growth in note) |
| `correction` | Auditable cancellation/reversal or one-time data repair; the corresponding append-only ledger remains the accounting source |

## Current RPC Side Effects

| RPC / Flow | History Type | Source | Amount | Notes |
| --- | --- | --- | --- | --- |
| `add_card_expense` | `card` | `card_expenses.id` | Expense amount | Posted/provision/card-installment expense creation writes one card feed row. |
| `update_card_expense` | none | none | none | Rewrites a posted expense impact and installment rows; no new feed row today. |
| `post_card_provision` | `card` | Posted `card_expenses.id` | Posted amount | Partial posting writes the posted amount, not the original provision total. |
| `cancel_card_provision` | `card` | `card_expenses.id` | Provision amount | Cancellation remains visible because it reverses limit/balance impact. |
| `cancel_card_expense` | `correction` | `card_expenses.id` | Actual debt reversal | Since BM5-b the amount is the expense's real debt contribution, not `amount`: for a posted multi-installment plan it is the sum of the remaining child rows (a carryover parent's `amount` carries the full plan total, but only remaining installments were added to debt). Childless legacy plans fall back to `amount`. |
| `cut_card_statement` / `cut_due_card_statements` | `card` | `card_statement_archives.id` | Statement amount | Statement cutting logs the movement into billed debt; installments are not logged separately. |
| `record_card_installment_carryover` | `card` | Imported `card_expenses.id` | Remaining imported amount | Captures pre-app paid/remaining installment context in `note`. |
| `pay_payment` | `payment` | `payments.id` | Paid amount | Bank source debits cash; credit-card source creates posted card spending; “Nakit / hesap dışı” changes no tracked balance and is named in the note. |
| `pay_payment_from_card_import` | `payment` | `payments.id` | Paid amount | Statement/current movement import path for a matched planned payment; credit-card source creates posted card spending on the bank row date. |
| `pay_card_statement` | `payment` | `card_statement_archives.id` | Paid amount (may be a partial payment) | Installment rows are not mutated; UI derives paidness from the paid archive link (`isInstallmentSettled`). Since K7 (`20260812110000`) a partial payment titles the row "… ekstresi kısmen ödendi" and the note carries the remaining statement balance; the archive stays open and its amount unchanged (remaining is derived from `card_statement_payments`). |
| `pay_card_debt` | `payment`; optional preceding `correction` | `cards.id` or `card_current_settlements.id` | Paid amount; exact historical excess for repair audit | Full current-balance payments use the payment settlement row. Exact legacy pre-cycle excess creates a source-less `historical_repair` settlement and correction audit without a second cash/card aggregate movement. Future scheduled installments are not closed. |
| `pay_loan_installment` | `loan` | `loan_installments.id` | Installment amount | Bank source is recorded in `note`; loan summary sync is DB-owned. |
| `settle_personal_debt` | `debt` | `debts.id` | Paid amount (full value or partial `p_amount`) | Covers both paying debt and collecting receivable; direction is in `note`. Partial payments keep the row `açık` with proportionally reduced `estimated_value_try`/`amount` and note the remaining value. Since `20260908170000` the body lives in `private.settle_personal_debt_internal`; `p_skip_account_move=true` leaves the bank balance untouched (money already moved by an SMS/bank movement) and appends "Bakiye SMS/banka hareketiyle zaten degismisti; tekrar oynatilmadi." to the note — the "hesabından ödendi / hesabına tahsil edildi" direction keywords are preserved. |
| `record_manual_account_movement` | `transfer` | `cards.id` | Movement amount | Manual bank-account in/out uses the affected account as source. |
| `record_sms_account_movement` | `transfer`; optional following `debt` | `cards.id`; `debts.id` | Movement amount; matched receivable/debt amount | Service-role SMS path stores the bank-local timestamp with explicit offset. Non-null `source_event_id` makes retries return without repeating balance, ledger, or history effects. Since `20260908170000` it also matches an open personal receivable (incoming) or debt (outgoing) by counterparty name + amount (exactly one candidate, TRY, amount ≤ value + max(5 TL, 1%)) and settles it through `private.settle_personal_debt_internal` with the account move skipped — the `debt` row carries the same `source_event_id` (different `source_table`, so no unique-index collision). Ambiguous or oversized matches write nothing and only report `debt_note`. Returns `jsonb` (card fields + `matched_debt` + `debt_note` + `replayed`). |
| `transfer_between_accounts` | `transfer` | Source `cards.id` | Transfer amount | One feed row represents both debit and credit sides. |
| `update_asset_value` | `asset` | `assets.id` | Absolute value change (may be 0 when only a contribution is logged) | Manual-valued asset (BES/Araç/Fon/Diğer) value update. Writes the `asset_value_events` row (value before/after, period contribution, date, note) and this feed row in one transaction; the `assets` AFTER UPDATE trigger is suppressed via `app.asset_event_suppress`. Direct `assets` updates (generic edit form) still produce an `asset_value_events` row through the trigger but no feed row. Replaces the removed client-side `recordAssetValueChange`, whose signed delta was rejected by `amount >= 0` for every decrease. |
| `trade_asset_with_account` | `asset` | `assets.id` | Trade amount | Buy debits the selected bank account; sell credits it. Asset value/quantity updates and account balance movement commit together. Since `20260908180000` a `Hisse` trade with quantity also inserts a `stock_trades` ledger row in the same transaction (no extra feed row). |
| `reset_card_import_data` | deletes scoped history | Non-paid/open import rows | n/a | Removes history tied only to a safely rebuildable working scope. It rejects cards whose current-settlement or paid-installment evidence would make historical replay unsafe. |
| `replace_card_statement_import` | rebuilds scoped history | PDF-covered open rows | PDF row amounts | Deletes only history belonging to replaced open rows, reuses canonical expense/payment/carryover writers, and records the aggregate reset/bank lock in append-only card ledger adjustments. Paid and later history is retained. |
| `reset_user_finance_data` | deletes all user history | User data reset | n/a | Full reset removes the feed with the rest of the user's finance data. |
| Ledger recompute/correction RPCs | none | Ledger tables | none | Card/account ledgers are the audit trail; dashboard history is not duplicated. |
| Data Health direct fixes | none | Direct table updates/deletes | none | Safe-fix preview/undo is Data Health state, not activity feed history. |
| Legacy provision debt repair (`20260802160000`) | `correction` | `cards.id` | Exact repaired provision gap | Runs once only when independent projections agree; the card ledger adjustment is the accounting record. |

## Change Checklist

When changing a mutation side effect:

1. Update the RPC implementation or repository/service wrapper.
2. Update `docs/RPC_ACTION_REFERENCE.md` if the user-visible action, RPC
   contract, or main effect changes.
3. Update this file if `type`, `source_table`, `source_id`, amount semantics, or
   write/delete behavior changes.
4. Check dashboard history and analysis consumers that group by `type` or
   `source_id`.
5. Run at least `git diff --check`; for code changes also run targeted tests,
   `npm run test:unit`, `npm run lint`, and `npm run build`.

## Existing card expense association (2026-10-15)

Read-side visibility (16 October): `utils/paymentHistory.ts` projects monthly
subscription matches by `payment_due_date`, retaining the bank date/amount.
An explicit expense id or the legacy SMS RPC's exact title + bank-SMS/Vade
note contract is evidence. Similar amounts, arbitrary SMS words and advancing
plans are insufficient. Expense cancellation/payment undo removes success;
undoing a later period's payment does not undo an earlier match. The projection
writes nothing and does not claim cash settled the card statement.

`reconcile_card_payment_expenses` (also called privately by the SMS writer)
appends a `payment` row with `source_table='payments'`, the payment id, actual
bank amount/date, `matched_card_expense_id`, and the original `payment_due_date`.
Both expense and payment-period identities are unique per user. No existing
history, card expense, balance, or ledger row is rewritten. It proves the bill
was charged to the card, not that cash paid the card statement. Activity feed
shows this association as neutral; realized cash flow classifies it as a
card-funded bill even after its payment plan is deleted or its funding changes.
The real expense remains the sole card-spending record. Old history has NULL
metadata; old backups remain compatible through column defaults. Metadata is
included in normal JSON history export/restore/reset, without another table.
