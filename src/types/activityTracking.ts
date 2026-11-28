import type { AccountLedger, BaseRow, CardExpense, CardLedger, TransactionHistory } from './database'

export type ActivityCheckpoint = BaseRow & { seen_at: string; balances: Record<string, number> }
export type ActivityReview = BaseRow & {
  item_key: string
  fingerprint: string
  status: 'open' | 'reviewed' | 'snoozed' | 'resolved'
  snoozed_until: string | null
}
export type RefundTracking = BaseRow & {
  expense_id: string
  expected_amount: number
  expected_by: string
  status: 'waiting' | 'matched' | 'cancelled'
  matched_kind: 'account' | 'card' | null
  matched_id: string | null
}
export type ActivityTrackingContext = {
  read_at: string
  ledger_since: string
  checkpoint: ActivityCheckpoint | null
  balances: Record<string, number>
  reviews: ActivityReview[]
  refunds: RefundTracking[]
  account_events: AccountLedger[]
  recent_expenses: CardExpense[]
  recent_history: TransactionHistory[]
  card_credits: CardLedger[]
  sms_errors: { id: string; created_at: string; error_message: string | null }[]
}
export type ReviewItem = {
  key: string
  fingerprint: string
  title: string
  reason: string
  href: string
  priority: number
  amount?: number
  group: 'movements' | 'dues' | 'accounts'
}
