import type { RecurringPayment } from '../_shared/automationRules.ts'
import { dueReminderStage, expectedPaymentDates, paymentOccurrenceRecorded } from '../_shared/trackingRules.ts'

type Database = { select<T>(table: string, params: Record<string, string | string[]>): Promise<T[]> }
type Candidate = { userId: string; notificationType: string; referenceId: string; payload: { title: string; body: string; url: string; tag: string } }
type Planned = RecurringPayment & { id: string; user_id: string; title: string; payment_method: string; amount: number | string; auto_source_card_id: string | null }
type Statement = { id: string; user_id: string; card_id: string; due_date: string | null; statement_debt_amount: number | string }
type StatementPayment = { statement_archive_id: string; amount: number | string }
type Debt = { id: string; user_id: string; due_date: string | null; direction: string }
type History = Parameters<typeof paymentOccurrenceRecorded>[0][number] & { user_id: string }
type Review = { user_id: string; item_key: string; fingerprint: string; status: string; snoozed_until: string | null }

/** Tutar bildirime kopyalanmaz; kısmi ekstre kalanında mevcut para sınırı kullanılır. */
export async function loadTrackingCandidates(db: Database, userIds: string[], today: string, payments: Planned[], toKurus: (value: number | string) => number): Promise<Candidate[]> {
  const filter = `in.(${userIds.join(',')})`
  const [statements, statementPayments, debts, history, reviews, refunds] = await Promise.all([
    db.select<Statement>('card_statement_archives', { select: 'id,user_id,card_id,due_date,statement_debt_amount', user_id: filter, status: 'eq.open' }),
    db.select<StatementPayment>('card_statement_payments', { select: 'statement_archive_id,amount', user_id: filter }),
    db.select<Debt>('debts', { select: 'id,user_id,due_date,direction', user_id: filter, status: 'eq.açık', direction: 'eq.borç_aldım' }),
    db.select<History>('transaction_history', { select: 'user_id,type,source_table,source_id,occurred_at,created_at,title,note,payment_due_date', user_id: filter, type: 'eq.payment' }),
    db.select<Review>('activity_reviews', { select: 'user_id,item_key,fingerprint,status,snoozed_until', user_id: filter }),
    db.select<{ id: string; user_id: string; expected_by: string; status: string }>('refund_tracking', { select: 'id,user_id,expected_by,status', user_id: filter, status: 'eq.waiting' }),
  ])
  const result: Candidate[] = []
  for (const statement of statements) {
    const stage = dueReminderStage(statement.due_date, today)
    const paid = statementPayments.filter(row => row.statement_archive_id === statement.id).reduce((sum, row) => sum + toKurus(row.amount), 0)
    if (!stage || toKurus(statement.statement_debt_amount) <= paid) continue
    result.push({ userId: statement.user_id, notificationType: 'card_statement_due', referenceId: `${statement.id}:${statement.due_date}:${stage}`,
      payload: { title: stage === 'overdue' ? 'Açık ekstrenin son ödeme tarihi geçti' : stage === 'today' ? 'Açık ekstrenin son ödeme günü' : 'Ekstre son ödemesine 3 gün kaldı', body: 'Güncel kalan tutarı ve banka ödeme durumunu kontrol et.', url: `/kartlar?section=kartlar&card=${statement.card_id}&panel=ekstreler`, tag: `statement-due-${statement.id}-${statement.due_date}-${stage}` } })
  }
  for (const debt of debts) {
    const stage = dueReminderStage(debt.due_date, today)
    if (!stage) continue
    result.push({ userId: debt.user_id, notificationType: 'personal_debt_due', referenceId: `${debt.id}:${debt.due_date}:${stage}`,
      payload: { title: stage === 'overdue' ? 'Kişisel borcun vadesi geçti' : stage === 'today' ? 'Kişisel borcun vadesi bugün' : 'Kişisel borcun vadesine 3 gün kaldı', body: 'Açık borcun güncel durumunu kontrol et.', url: '/borclar/kisiler', tag: `debt-due-${debt.id}-${debt.due_date}-${stage}` } })
  }
  for (const payment of payments) for (const due of expectedPaymentDates(payment, today)) {
    if (paymentOccurrenceRecorded(history.filter(row => row.user_id === payment.user_id), payment.id, due)) continue
    const review = reviews.find(row => row.user_id === payment.user_id && row.item_key === `missing:${payment.id}:${due}`)
    const fingerprint = `${due}:${toKurus(payment.amount)}:${payment.auto_source_card_id ?? ''}`
    if (review?.fingerprint === fingerprint && review.status !== 'open' && (review.status !== 'snoozed' || Date.parse(review.snoozed_until ?? '') > Date.now())) continue
    result.push({ userId: payment.user_id, notificationType: 'expected_payment_missing', referenceId: `${payment.id}:${due}`,
      payload: { title: 'Beklenen otomatik ödeme hareketi görülmedi', body: 'Bankadan kontrol et; SMS eksik veya gecikmiş olabilir. Ödeme yapılmadığı anlamına gelmez.', url: '/kartlar?tracking=1#islem-takibi', tag: `expected-payment-${payment.id}-${due}` } })
  }
  for (const refund of refunds) {
    if (refund.expected_by >= today) continue
    result.push({ userId: refund.user_id, notificationType: 'refund_expected', referenceId: `${refund.id}:${refund.expected_by}`,
      payload: { title: 'Beklenen iadenin tarihi geçti', body: 'Gelen hareketleri kontrol edip doğru iadeyi mevcut kayda bağla.', url: '/kartlar?tracking=1#islem-takibi', tag: `refund-expected-${refund.id}-${refund.expected_by}` } })
  }
  return result
}
