import type { FinanceSnapshot } from '../data/repositories/financeSnapshotRepo'
import type { ActivityReview, ActivityTrackingContext, RefundTracking, ReviewItem } from '../types/activityTracking'
import type { CardExpense, ForeignCardSms } from '../types/database'
import { calendarDays, expectedPaymentDates, paymentOccurrenceRecorded } from '../../supabase/functions/_shared/trackingRules'
import { salaryEventDay } from '../../supabase/functions/_shared/automationRules'
import { buildStatementPaidMap, statementRemainingAmount } from './cardStatementPayments'
import { diffTL, equalsTL, greaterThanTL, sumKurus, toKurus, toTL } from './money'
import { isPaymentUndoRow } from './paymentHistory'
import { buildReconciliationItems, latestReconciliationByCard } from './reconciliation'
import { discoverSubscriptions } from './subscriptionDiscovery'
import { buildHealthCounts } from './dataHealthSummary'

export const trackingToday = (date = new Date()) => salaryEventDay(date.toISOString())
const cardHref = (id: string, panel = 'donem') => `/kartlar?section=kartlar&card=${encodeURIComponent(id)}&panel=${panel}`

/** Onay yalnız aynı kanıta aittir; tutar, vade veya kayıt değişirse yeniden açılır. */
export function reviewIsHidden(item: Pick<ReviewItem, 'key' | 'fingerprint'>, reviews: ActivityReview[], now: Date): boolean {
  const review = reviews.find(row => row.item_key === item.key && row.fingerprint === item.fingerprint)
  return Boolean(review && review.status !== 'open' && (review.status !== 'snoozed' || (review.snoozed_until && Date.parse(review.snoozed_until) > now.getTime())))
}

export function buildActivityReviewItems(data: FinanceSnapshot, context: ActivityTrackingContext, foreign: ForeignCardSms[], today = trackingToday()): ReviewItem[] {
  const items: ReviewItem[] = []
  const paid = buildStatementPaidMap(data.cardStatementPayments)
  for (const statement of data.cardStatements) {
    const amount = statementRemainingAmount(statement, paid)
    if (statement.status !== 'open' || !statement.due_date || !greaterThanTL(amount, 0) || calendarDays(today, statement.due_date) > 3) continue
    const card = data.cards.find(row => row.id === statement.card_id)
    items.push({ key: `due:statement:${statement.id}`, fingerprint: `${statement.due_date}:${toKurus(amount)}`,
      title: `${card?.card_name ?? 'Kart'} ekstresi`, reason: `${statement.due_date < today ? 'Son ödeme tarihi geçti' : 'Son ödeme tarihi yaklaşıyor'} · ${statement.due_date}`,
      href: cardHref(statement.card_id, 'ekstreler'), priority: statement.due_date < today ? 0 : 1, amount, group: 'dues' })
  }
  for (const debt of data.debts) {
    if (debt.status !== 'açık' || !debt.due_date || calendarDays(today, debt.due_date) > 3) continue
    items.push({ key: `due:debt:${debt.id}`, fingerprint: `${debt.due_date}:${debt.updated_at}:${debt.amount}`,
      title: `${debt.person_name} · ${debt.direction === 'borç_verdim' ? 'Alacak' : 'Borç'}`,
      reason: `${debt.due_date < today ? 'Vadesi geçti' : 'Vadesi yaklaşıyor'} · ${debt.due_date}`,
      href: '/borclar/kisiler', priority: debt.due_date < today ? 0 : 1, group: 'dues',
      ...(debt.value_type === 'TRY' ? { amount: debt.amount } : {}) })
  }
  for (const payment of data.payments) for (const due of expectedPaymentDates(payment, today)) {
    if (paymentOccurrenceRecorded(data.transactionHistory, payment.id, due)) continue
    items.push({ key: `missing:${payment.id}:${due}`, fingerprint: `${due}:${toKurus(payment.amount)}:${payment.auto_source_card_id ?? ''}`,
      title: payment.title, reason: `${due} için beklenen otomatik ödeme hareketi görülmedi. Bankadan kontrol et; SMS eksik veya gecikmiş olabilir.`,
      href: '/odemeler?view=plans', priority: 1, group: 'movements' })
  }
  for (const sms of context.sms_errors) items.push({ key: `sms:${sms.id}`, fingerprint: sms.created_at,
    title: 'İşlenemeyen banka SMS’i', reason: 'SMS işleme hatası kaydı var. Kaynak mesajı ve güncel hareketleri karşılaştır.',
    href: '/veri-sagligi/islemler#sms', priority: 1, group: 'movements' })
  for (const sms of foreign) items.push({ key: `foreign:${sms.id}`, fingerprint: sms.updated_at,
    title: 'Kesin TL tutarı bekleniyor', reason: `${sms.currency} işlemi henüz TL toplamlarına dahil değil.`,
    href: '/kartlar?section=kartlar#doviz-sms', priority: 1, group: 'movements' })
  for (const expense of data.cardExpenses) {
    if (expense.status === 'cancelled' || calendarDays(expense.spent_at.slice(0, 10), today) > 90 || (expense.category && expense.category !== 'Diğer')) continue
    items.push({ key: `category:${expense.id}`, fingerprint: `${expense.updated_at}:${expense.category}`,
      title: expense.description || 'Kategori bekleyen hareket', reason: 'Kategori boş veya Diğer; sınıflandırmayı kontrol et.',
      href: cardHref(expense.card_id, 'kategoriler'), priority: 4, amount: expense.amount, group: 'movements' })
  }
  for (const entry of buildReconciliationItems(data.cards, latestReconciliationByCard(data.accountReconciliations), new Date(`${today}T12:00:00+03:00`))) {
    if (entry.status === 'ok') continue
    items.push({ key: `reconciliation:${entry.card.id}`, fingerprint: `${entry.last?.id ?? 'never'}:${entry.status}`,
      title: entry.card.card_name, reason: entry.status === 'drift' ? 'Son banka karşılaştırmasında açık fark var.' : 'Hesap bakiyesini veya kart borcunu bankayla karşılaştır.',
      href: '/veri-sagligi', priority: entry.status === 'drift' ? 1 : 3, group: 'accounts' })
  }
  for (const id of buildHealthCounts(data).issueIds) items.push({ key: `reconciliation:health:${id}`, fingerprint: `${id}:${[...data.cards, ...data.loans, ...data.cardExpenses].find(row => id.endsWith(row.id))?.updated_at ?? ''}`,
    title: 'Veri kontrolü bulgusu', reason: 'Finansal kayıtların tutarlılığı için ayrıntılı kontrolü aç.', href: '/veri-sagligi', priority: 2, group: 'accounts' })
  for (const candidate of discoverSubscriptions(data.cardExpenses, data.payments, new Date(`${today}T12:00:00+03:00`))) {
    if (!candidate.isActive || candidate.status === 'planned') continue
    items.push({ key: `subscription:${candidate.id.replace(/[^A-Za-z0-9:._-]/g, '_').slice(0, 110)}`,
      fingerprint: `${candidate.dates.at(-1)}:${toKurus(candidate.amount)}:${candidate.status}`,
      title: candidate.merchant, reason: 'Düzenli harcama adayı; kayıtlı planını kontrol et.',
      href: '/odemeler?view=plans#abonelikler', priority: 4, group: 'movements' })
  }
  for (const refund of context.refunds.filter(row => row.status === 'waiting')) {
    const expense = data.cardExpenses.find(row => row.id === refund.expense_id)
    items.push({ key: `refund:${refund.id}`, fingerprint: `${refund.expected_by}:${toKurus(refund.expected_amount)}:${refund.updated_at}`,
      title: `${expense?.description ?? 'Harcama'} · İade`, reason: refund.expected_by < today ? 'İade için beklenen tarih geçti; gelen hareketleri kontrol et.' : `Beklenen iade tarihi: ${refund.expected_by}`,
      href: '/kartlar?tracking=1#islem-takibi', priority: refund.expected_by < today ? 1 : 3, amount: refund.expected_amount, group: 'movements' })
  }
  return items.sort((a, b) => a.priority - b.priority || a.key.localeCompare(b.key))
}

export function recentActivity(context: ActivityTrackingContext) {
  const since = context.checkpoint?.seen_at
  const fresh = (created: string) => Boolean(since && Date.parse(created) > Date.parse(since) && Date.parse(created) <= Date.parse(context.read_at))
  return {
    expenses: context.recent_expenses.filter(row => fresh(row.created_at) && row.status !== 'cancelled'),
    history: context.recent_history.filter(row => fresh(row.created_at) && row.type !== 'card' && !row.matched_card_expense_id),
    accountEvents: context.account_events.filter(row => fresh(row.created_at) && row.kind !== 'opening'),
  }
}

/** Bakiye farkını aynı okumanın checkpoint/ledger verisi açıklar; UI snapshot'ı karışmaz. */
export function balanceExplanations(context: ActivityTrackingContext) {
  const checkpoint = context.checkpoint
  if (!checkpoint || Date.parse(checkpoint.seen_at) < Date.parse(context.ledger_since)) return []
  return Object.entries(context.balances).flatMap(([cardId, balance]) => {
    const before = checkpoint.balances[cardId]
    if (!Number.isFinite(before)) return []
    const events = context.account_events.filter(row => row.card_id === cardId && Date.parse(row.created_at) > Date.parse(checkpoint.seen_at) && Date.parse(row.created_at) <= Date.parse(context.read_at))
    const recorded = toTL(sumKurus(events.map(row => row.amount_kurus)))
    const change = diffTL(balance, before)
    return [{ cardId, before, balance, change, recorded, unexplained: diffTL(change, recorded), events }]
  })
}

export type RefundCandidate = { kind: 'account' | 'card'; id: string; cardId: string; date: string; note: string | null }
export function refundCandidates(refund: RefundTracking, expense: CardExpense | undefined, context: ActivityTrackingContext): RefundCandidate[] {
  if (!expense || refund.status !== 'waiting') return []
  const used = new Set(context.refunds.filter(row => row.status === 'matched').map(row => `${row.matched_kind}:${row.matched_id}`))
  const possible = [
    ...context.account_events.filter(row => row.kind === 'deposit' && row.amount_kurus > 0 && equalsTL(toTL(row.amount_kurus), refund.expected_amount))
      .map(row => ({ kind: 'account' as const, id: row.id, cardId: row.card_id, date: row.occurred_at, note: row.note })),
    ...context.card_credits.filter(row => row.card_id === expense.card_id && row.kind === 'credit' && equalsTL(toTL(-row.amount_kurus), refund.expected_amount))
      .map(row => ({ kind: 'card' as const, id: row.id, cardId: row.card_id, date: row.occurred_at, note: row.note })),
  ]
  return possible.filter(row => !used.has(`${row.kind}:${row.id}`) && salaryEventDay(row.date) >= expense.spent_at.slice(0, 10) && Date.parse(row.date) <= Date.parse(context.read_at))
}

export function expenseStory(expense: CardExpense, data: FinanceSnapshot): string[] {
  const sourceLabels: Record<string, string> = { sms: 'SMS kaynağından kaydedildi', statement_import: 'Ekstre PDF’sinden aktarıldı', movement_import: 'Banka hareketlerinden aktarıldı', receipt_scan: 'Fişten aktarıldı', manual: 'Elle kaydedildi', payment_auto: 'Ödeme planından kaydedildi', carryover: 'Devir olarak kaydedildi' }
  const story = [sourceLabels[expense.source ?? ''] ?? 'Kayıt kaynağı belirtilmemiş']
  story.push(expense.status === 'cancelled' ? 'Harcama iptal edildi' : expense.status === 'provision' ? 'Provizyonda bekliyor' : 'Kart hareketi kesinleşti')
  const paymentStacks = new Map<string, Array<string | null>>()
  for (const row of data.transactionHistory.toSorted((a, b) => a.occurred_at.localeCompare(b.occurred_at) || a.created_at.localeCompare(b.created_at))) {
    if (row.type !== 'payment' || row.source_table !== 'payments' || !row.source_id) continue
    const stack = paymentStacks.get(row.source_id) ?? []
    if (isPaymentUndoRow(row)) stack.pop()
    else stack.push(row.matched_card_expense_id ?? null)
    paymentStacks.set(row.source_id, stack)
  }
  if (expense.status !== 'cancelled' && [...paymentStacks.values()].some(stack => stack.includes(expense.id))) story.push('Kayıtlı ödeme planıyla bağlantı mevcut; kart ekstresinin ödendiği anlamına gelmez')
  const statement = data.cardStatements.find(row => row.id === expense.statement_archive_id)
  if (statement) {
    story.push(`Ekstreye dahil · ${statement.statement_date}`)
    if (statement.reconciled_at && statement.reconciled_bank_amount !== null && equalsTL(statement.reconciled_bank_amount, statement.statement_debt_amount)) story.push('Ekstre toplamı bankayla karşılaştırıldı; tek tek satır doğrulaması değildir')
    const remaining = statementRemainingAmount(statement, buildStatementPaidMap(data.cardStatementPayments))
    story.push(greaterThanTL(remaining, 0) ? 'Ekstrenin ödenmemiş tutarı var' : 'Ekstrenin ödenmemiş tutarı kalmadı')
  } else if (expense.source === 'statement_import') story.push('PDF kaynağı var; ilişkili ekstre arşivi bu okumada yok')
  return story
}

export function weeklyTrackingKey(today: string): string {
  const date = new Date(`${today}T00:00:00Z`)
  const weekday = date.getUTCDay() || 7
  date.setUTCDate(date.getUTCDate() - weekday + 1)
  return date.toISOString().slice(0, 10)
}

/** Tek kayıt değişse bile tamamlanan haftalık adım yeniden incelenebilir. */
export function weeklyFingerprint(items: ReviewItem[], group: ReviewItem['group']): string {
  // Sabit, güvenlik amaçlı olmayan FNV-1a özeti; para/kimlik sunucuya serbest metin olarak yazılmaz.
  const value = JSON.stringify(items.filter(item => item.group === group).map(item => [item.key, item.fingerprint]).sort())
  let hash = 2166136261
  for (let i = 0; i < value.length; i++) hash = Math.imul(hash ^ value.charCodeAt(i), 16777619)
  return (hash >>> 0).toString(16)
}
