# Supabase RPC Action Reference

`fetch_finance_snapshot` resolves a cancelled SMS expense reference through `private.payment_sms_evidence` only for a uniquely verified active twin. This projection leaves the underlying history unchanged.

28 Kasım işlem takibi (`docs/ACTIVITY_TRACKING.md`):

| RPC | Kullanıcı eylemi | Sözleşme |
| --- | --- | --- |
| `fetch_activity_tracking()` | Özet/Hesaplar takip okuması | Sahibe ait aynı okumanın zamanı, bakiye fotoğrafı, checkpoint, incelemeler, iadeler ve ledger/SMS kanıtı. |
| `acknowledge_activity(p_read_at,p_balances)` | Bu okumayı gördüm | Monoton checkpoint; yalnız takip fotoğrafı, bakiye yazımı yok. |
| `set_activity_review(p_key,p_fingerprint,p_status,p_snoozed_until)` | İncele/ertele/çöz/yeniden aç ve haftalık adım | Sahibe ait anahtar + kanıt; finansal durum değişmez. |
| `track_expense_refund(p_expense_id,p_amount,p_expected_by)` | İade beklentisi aç | Tek harcama/tek takip, aynı gövde güvenli tekrar; farklı gövde reddi, tutar tavanı. |
| `match_tracked_refund(p_refund_id,p_kind,p_event_id)` | Mevcut iade hareketini onayla | Sahiplik/tutar/tarih/yön/kart ve tek kanıt kontrolü; ledger/history yazmaz. |
| `cancel_refund_tracking(p_refund_id)` | Beklentiyi kapat | Yalnız waiting takip kapanır; para etkisi yok. |

Atomik restore takipleri de içerir; ledger yeniden doğduğu için eşleşmiş iadeyi
waiting durumuna çevirir, checkpoint'i yeniden başlatır. Bildirim claim'inde
yeni türlerin mevcut payments/statements tercihleri tekrar kontrol edilir.

8 Kasım bağlı akış RPC'leri: `docs/LINKED_FINANCE_WORKFLOWS.md`.
`classify_account_income(p_movement_id,p_kind,p_debt_id,p_debt_amount)` kaydedilmiş
girişi etiketler veya açık TL alacağını skip-account helper ile azaltır.
Kaynak kilidi/tek sınıf güvenli retry'dır; banka tekrar yazılmaz.
`complete_car_service(p_request_id,p_input)` sahipli/sürümü güncel hatırlatıcıyı
gider seçimi, km ve sonraki planla atomik tamamlar; aynı UUID/gövde makbuz okur.
Doğrudan tablo yazması yoktur. Migration: 20261108140000_linked_finance_workflows.sql.

Last reviewed: 2026-11-07

This file maps Supabase RPCs to the user-visible actions that call them. Keep it
updated whenever a page action, repository wrapper, or migration changes an RPC
contract.

For `transaction_history` side effects, type/source conventions, and no-history
repair rules, keep `docs/TRANSACTION_HISTORY.md` aligned with this file.

## Snapshot Read

| RPC | Called From | User-Visible Action | Main Effect |
| --- | --- | --- | --- |
| `fetch_finance_snapshot` | `fetchFinanceSnapshot` in `financeSnapshotRepo` | App open / dashboard–analysis snapshot load | Read-only (`stable`, security invoker): returns all 17 snapshot tables in one JSON payload so mobile startup pays 1 HTTP round-trip instead of 17. Window (`p_window_start`/`p_window_start_date`) and `p_statement_limit` come from the client so `SNAPSHOT_HISTORY_MONTHS`/`STATEMENT_ARCHIVE_LIMIT` keep a single source; filters/ordering are the exact twin of the legacy per-table queries. Missing OPTIONAL tables are reported in `missing_tables` (the `optionalRows` twin — a migration-pending environment degrades gracefully instead of erroring), while a missing required table still errors. If the RPC itself is not deployed yet, the repo falls back to the legacy 17-query path. Contract test: `supabase/tests/finance_snapshot_rpc.sql`; migration `20260824220000_fetch_finance_snapshot_rpc.sql`. |

## Daily Maintenance

| RPC | Called From | User-Visible Action | Main Effect |
| --- | --- | --- | --- |
| `post_due_card_installments` | `runFinanceMaintenance`, `run_scheduled_card_maintenance` | App open/server daily maintenance | Moves scheduled card installments whose exact due date has passed into `current_period_spending`; returns processed row count |
| `cut_due_card_statements` | `runFinanceMaintenance`, `cutDueCardStatements` | App open/cards page maintenance | Cuts any due credit-card statements for the signed-in user after due installments have been posted; cards whose spending belongs entirely to the next statement are skipped without error; returns cut count |

`reconcile_card_payment_expenses()` is authenticated and has no user/card
arguments. Called by `runFinanceMaintenance`, `reconcileCardPaymentExpenses`
in `cardsRepo` after imports, and after saving a bank-auto plan. Returns linked
period count, advances only uniquely proven pending periods and appends payment
history; existing expenses/cards/ledgers are unchanged. The private user/card
variant is not client-callable; `record_sms_card_expense` calls it for its
service-validated owner/card. Contract: `docs/FINANCE_RULES.md`; migration
`20261015010000_variable_bill_matching.sql`; regression
`supabase/tests/variable_bill_matching.sql`.

## Cards And Statements

| RPC | Called From | User-Visible Action | Main Effect |
| --- | --- | --- | --- |
| `add_card_expense` | `addCardExpense` in `cardsRepo` | Cards page: add card expense/provision/installment expense | Inserts `card_expenses`; updates credit-card `debt_amount`, `current_period_spending`, and/or `provision_amount`; bank-card spending debits `current_balance`. Optional `p_source_event_id` makes a retry return the existing row without repeating any financial effect. |
| `update_card_expense` | `updateCardExpense` in `cardsRepo` | Cards page: edit an unstatemented posted expense | Reverses previous posted impact, writes new expense values, recreates installment rows. Rejects a directly archived expense or an installment parent with any archived child. On a bank-account (debit) card the sufficiency check runs against the balance AFTER the old amount is refunded (`20260812120000`); the earlier version compared a pre-refund snapshot and rejected legitimate edits that lowered the amount. pgTAP: `faz_f_db_fixes.sql`. |
| `post_card_provision` | `applyCardProvision` in `cardsRepo` | Cards page: post a provision | Moves all or part of a provision into posted current-period spending. Installment due dates derive from the transaction day (`spent_at + n months`, NOT month-start), every overdue installment is posted immediately, and current-period spending grows by the sum of overdue installments; `context_id` is preserved on partial posts (restored by `20260812090000` after the `20260811100000` regression, pgTAP: `provision_post_semantics.sql`) |
| `post_due_card_installments` | Finance maintenance | Time-based installment posting | Changes due scheduled card-installment rows to `posted` and adds their amount to current-period spending without changing total debt |
| `cancel_card_provision` | `applyCardProvision` in `cardsRepo` | Cards page: cancel a provision | Removes provision from card debt/limit impact and marks the expense `cancelled` |
| `cancel_card_expense` | `cancelCardExpense` in `cardsRepo` | Reconciliation: cancel any expense | Cancels a posted or provision expense, reverses total debt plus the exact visible split bucket, removes installments, logs correction |
| `cut_card_statement` | `cutCardStatement` in `cardsRepo` | Low-frequency/manual statement cut helper | Creates or returns the period archive and moves current-period spending into open statement debt; eligible child rows are attached under a transaction-local guarded context so direct reassignment cannot bypass aggregate movement |
| `set_statement_reconciliation` | `setStatementReconciliation` in `cardsRepo` | Statement import/reconciliation | Stores bank statement reconciliation amount and note for a card period |
| `pay_payment_from_card_import` | `payPaymentFromCardImport` in `cardsRepo` | Statement/current movement import: matched planned payment row | Adds the matched bill as posted credit-card spending on the bank row date and advances/closes the planned payment; source event retries are no-ops. |
| `record_card_installment_carryover` | `recordCardInstallmentCarryover` in `cardsRepo` | Cards page/import: current installment number is greater than one | Adds only current/future open installment rows and remaining card debt; earlier installments are represented by the parent note, not recreated as synthetic paid rows. Source event retries do not recreate the plan. |
| `reset_card_import_data` | no TS caller since Faz C — DB-only maintenance helper (typed in `database.ts`; the import UI never exposed destructive clean import) | Guarded maintenance helper, run manually via SQL | Clears only the non-paid/open working scope under a user/card-bound DB context. It fails before mutation with an explicit message when current-settlement or paid-statement installment history would require reconstructing immutable evidence — those two preconditions were lost in `20260805120000` and restored in `20260812120000` (guard triggers blocked the delete either way, but the user only saw a generic trigger error). pgTAP: `faz_f_db_fixes.sql`. |
| `replace_card_statement_import` | `replaceCardStatementImport` in `cardsRepo` | Statement PDF import | Rebuilds through the bank cutoff, returns later movements from an unpaid provisional archive to the current period, and reconciles the new archive in one transaction. Existing payment evidence, a newer bank-confirmed archive, or an overlapping plan with a later posted archived installment blocks replacement. A carryover without a parent ID reuses a unique same-card parent with matching count, description and protected history, otherwise it creates a new plan. |

`reset_card_data` and its repository helper were removed in the 2026-08-02
hardening pass because that legacy RPC could not safely erase immutable statement/
current-settlement evidence. Full user reset is the supported destructive reset.

The detailed field transitions for these RPCs live in
`docs/CARD_DEBT_TRANSITIONS.md`.

Statement import also uses `post_card_debt_correction` for DenizBank `+ TL`
credit/refund rows so the net statement total matches the bank archive without
rewriting historical expenses.

## Payments And Obligations

| RPC | Called From | User-Visible Action | Main Effect |
| --- | --- | --- | --- |
| `pay_payment` | `submitFinanceObligationPayment` | Planned payments page/dashboard obligation modal | Marks one payment paid or advances monthly recurrence; bank source debits `current_balance`, credit-card source increases `debt_amount` / `current_period_spending` and creates posted card spending; “Nakit / hesap dışı” writes history without changing a tracked balance |
| `pay_card_statement` | `submitFinanceObligationPayment` | Pay open credit-card statement | Uses the archived bank amount, debits the source account, marks the statement paid, reduces card debt, and reprojects statement debt from remaining open archives. It does not mutate linked installments and aggregate drift does not block payment — EXCEPT when the card's statement bucket is already zero: that means the archive's debt was settled through another flow (e.g. `pay_card_debt`), so the RPC refuses instead of debiting the bank a second time (`20260812091000`, pgTAP: `statement_double_payment_guard.sql`). Optional `p_skip_source_debit` (BM-3/B4): when a bank SMS already debited the source account, the statement is settled without a second debit. Optional `p_amount` (K7, `20260812110000`) enables partial/minimum statement payments: the amount is appended to `card_statement_payments`, the archive amount itself never changes, and the remaining balance is derived (`archive.statement_debt_amount − Σ payments`). A payment equal to the remaining balance (or an omitted `p_amount`) closes the archive; anything smaller leaves it open. The card's statement bucket is reprojected as the sum of open archives' REMAINING amounts. pgTAP: `partial_statement_payment.sql`. |
| `pay_card_debt` | `submitFinanceObligationPayment` | Manual credit-card debt payment ("Borç öde" on the cards page card row, plus the obligations calendar item) | Debits a bank account and reduces card debt. A full current-period payment uses a payment settlement. Exact pre-cycle excess left by a legacy aggregate payment first enters a source-less `historical_repair` settlement without a second debit; ambiguous movement sets reject and roll back the whole payment. Direct child marker writes remain rejected. Optional `p_skip_source_debit` (BM-3/B4): when a bank SMS already debited the source account, the payment is recorded without a second debit. |
| `pay_loan_installment` | `submitFinanceObligationPayment` | Pay loan installment | Debits a bank account, marks installment paid, syncs loan summary through DB invariants |
| `settle_personal_debt` | `submitFinanceObligationPayment` | Settle personal debt or collect receivable | Updates bank-account balance. Since BM-8 an optional `p_amount` allows a partial payment: null/full amount closes the debt row, a smaller amount reduces it and leaves the row open. Optional `p_skip_account_move` closes/reduces the record without touching the balance. When skip is true, `p_account_card_id` may be null; the drawer hides account selection and can settle without any bank accounts. Supplied account IDs remain ownership-validated. |
| `list_personal_debt_sms_movements` | `fetchPersonalDebtSmsMovements` | List up to 30 unused incoming/outgoing bank SMS movements for an open TL record | Read-only, owner scoped, filters previously classified and linked movements |
| `submit_finance_payment` with `link_personal_debt_sms_movement` | `submitFinanceObligationPayment` | Link an existing SMS movement to an open TL debt or receivable | Validates ownership, direction and amount, records the settlement with the source date and a replay-safe receipt. Incoming links share `classify_account_income`. No bank balance or account ledger write. |

`pay_card_installment` and `unpay_card_installment` were dropped from the
database and from `src/types/database.ts` (migration
`20260810150000_drop_dead_installment_rpcs.sql`): installments are not paid
individually — payment flows through the statement/settlement model.

## Bank Accounts

| RPC | Called From | User-Visible Action | Main Effect |
| --- | --- | --- | --- |
| `transfer_between_accounts` | `submitAccountMovement` | Cards page/account center: bank-to-bank transfer | Moves money between two `banka_karti` accounts and writes history |
| `record_manual_account_movement` | `submitAccountMovement` | Cards page/account center: manual deposit/withdrawal | Applies one account balance delta and writes history in one transaction |
| `record_sms_account_movement` | `parse-sms` edge function (service role only) | SMS automation: bank account in/out movement | Normal numbers use digits-only exact match, then mutual containment with a 6-digit minimum. Since `20261107130000`, Yapı Kredi masked numbers retain the mask and require one bank-account candidate in that bank by visible prefix/suffix or stored mask (cash excluded). Ambiguous/cross-user global matches are rejected. Applies the balance delta and writes history at explicit Turkey-offset SMS time; reported current balance is not a second movement. Masked counterparties cannot settle personal debts. Existing signature unchanged. Optional `p_source_event_id` makes retries no-ops under the card lock + unique index. Minute-only SMS requires an external stable event ID. |
| `record_card_sms_delivery` | `parse-sms` (service role only) | TL card SMS | Locks caller ID and message hash per user, returns expense ID and replay status. |
| `record_sms_card_expense` | `record_card_sms_delivery` (service role only) | SMS automation: credit-card expense | Makes the SMS event idempotent, reconciles one unambiguous same-card/near-date/tolerant-amount `bank_auto` payment and advances its recurrence, or attaches a late SMS to the already-posted automatic fallback. Ambiguous candidates are not guessed. |

## Assets

| RPC | Called From | User-Visible Action | Main Effect |
| --- | --- | --- | --- |
| `update_asset_value` | `updateAssetValue` (`services/assetValueHistory.ts`) | Assets page: "Değer güncelle" on a manual-valued asset card (value + period contribution + date + note) | Updates `assets.estimated_value_try`, appends an `asset_value_events` row and one `asset` history row in a single transaction; rejects auto-valued and gold-ledger rows |
| `trade_asset_with_account` | `submitAssetTrade` | Assets page: buy/sell an existing asset with a selected bank account | Buy debits a `banka_karti` and increases asset value/quantity; sell credits a `banka_karti` and decreases asset value/quantity (proportional to sold quantity); writes one asset history row and, for `Hisse` with quantity, one `stock_trades` ledger row |

## Savings Goals

| RPC | Called From | User-Visible Action | Main Effect |
| --- | --- | --- | --- |
| `upsert_savings_goal` | `upsertSavingsGoalWithComponents` in `savingsGoalsRepo` | Savings goals panel: create/edit a goal (simple or composite) | Upserts one `savings_goals` row plus its `savings_goal_components` in a single transaction; for composite goals the goal's target/current totals are derived from the components on the server (D2). Returns the goal id |

## Ledger Repair

| RPC | Called From | User-Visible Action | Main Effect |
| --- | --- | --- | --- |
| `recompute_card_debt_from_ledger` | `recomputeCardDebt` | Card ledger panel repair | Resets `cards.debt_amount` to the exact card-ledger projection while suppressing a duplicate ledger event |
| `post_card_debt_correction` | `postCardDebtCorrection` | Card ledger panel correction | Applies a signed card debt adjustment; the card-ledger trigger records it as an auditable `adjustment` note |
| `reconcile_card_bank_snapshot` | `reconcileCardBankSnapshot` | Cards summary / live reconciliation | Sets total debt to the bank's total remaining card burden without changing visible buckets; repairs only exact historical paid-statement allocation gaps and records an auditable ledger adjustment |
| `recompute_account_balance_from_ledger` | `recomputeAccountBalance` | Account ledger panel repair | Resets bank-account balance to the exact account-ledger projection |
| `post_account_balance_correction` | `postAccountBalanceCorrection` | Account ledger panel correction | Applies a signed bank-account balance adjustment with an auditable note |

## Data Health

| RPC | Called From | User-Visible Action | Main Effect |
| --- | --- | --- | --- |
| `apply_data_health_safe_repairs` | `dataHealthRepairs` / `DataHealthPage.actions` | Individual source recompute / previewed card-account bulk repair | Applies one 1..100-entry, duplicate-free card/account or loan domain plan after owner/type locks and exact `updated_at` validation; stale input rolls back the domain plan, while canonical request-bound idempotency returns the original receipt on replay |
| `update_card_expense_health_metadata` | `cardsRepo` / `DataHealthCardExpenseReview` | Complete flagged description/category | Locks card → expense, rejects stale/cancelled rows, and updates only non-financial metadata without changing archive totals |
| `reset_user_finance_data` | `dataHealthRepo`, `backupRepo` | Data health reset / restore pre-wipe | In one auth.uid-bound transaction deletes the signed-in user's finance/support rows child-first, safely breaks settlement RESTRICT links, and clears repair receipts plus owner SMS/notification logs while preserving ownerless diagnostics |
| `acknowledge_data_health_issues` | `acknowledgeDataHealthIssues` in `dataHealthRepo` (batched by 500), `backupRepo` restore | Data health: dismiss/acknowledge findings; restore replays saved acknowledgements | Upserts own-row `data_health_issue_acknowledgements` entries for the given issue ids so acknowledged findings stay hidden |
| `clear_data_health_issue_acknowledgements` | `clearDataHealthIssueAcknowledgements` in `dataHealthRepo` | Data health: bring back all dismissed findings | Deletes all of the signed-in user's issue acknowledgements |

The bulk planner excludes `loanTotals`; an individual loan finding submits a
loan-only plan so card and loan lock domains are never mixed. Each accepted new
plan records one `data_health_repair_runs` row. Applied/skipped targets receive
per-target `data_health_repair_steps` before/after receipts; a pre-mutation
conflict/failure records one diagnostic step without fabricated snapshots.
Authenticated clients have own-row SELECT only on those tables.

Remaining guarded technical fixes use optimistic singleton updates through
`dataHealthRepo`. Structural card-plan changes and ambiguous financial truth are
sent to canonical domain/reconciliation actions instead of direct updates.

## Schema And Trigger Functions

These functions are database infrastructure, not direct app actions:

- `set_updated_at`
- `touch_updated_at`
- `record_card_debt_event`
- `record_account_balance_event`
- `private.debit_bank_account`
- `private.credit_bank_account`
- `private.guard_current_settlement_allocation`
- `clamp_card_breakdown`
- `sync_loan_summary`
- `derive_card_expense_installment_amount`
- `run_scheduled_card_maintenance`

If one of these changes, update the relevant business-rule document as well as
this reference when user-visible behavior changes.
