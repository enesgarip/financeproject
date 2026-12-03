import type { Card, CardExpense, Payment, TransactionHistory } from '../types/database'
import { dateInputValue, startOfMonth } from './date'
import { buildCreditCardIdCheck, paymentOccurrenceInMonth, paymentUsesCreditCard } from './financeObligationRules'
import { sumTL } from './money'
import { buildPaymentObligation, type FinanceObligation } from './obligations'
import { matchedPaymentsInMonth, paidPaymentIdsInMonth } from './paymentHistory'

export type DashboardBill = {
  id: string
  title: string
  date: string
  amount: number | null
  estimated: boolean
  status: 'pending' | 'paid' | 'matched' | 'reversed'
  automatic: boolean
  obligation: FinanceObligation | null
}

/** Yalnız cari ayın plan takibi. Bu tutarlar harcama toplamına eklenmez.
 * Kart talimatının ödendi kanıtı kayıt ayı değil, eşleşmenin vade ayıdır. */
export function buildDashboardBills(payments: Payment[], history: TransactionHistory[], expenses: CardExpense[], cards: Card[], today: Date) {
  const month = startOfMonth(today)
  const monthKey = dateInputValue(month).slice(0, 7)
  const matches = matchedPaymentsInMonth(history, month, expenses)
  const paidIds = paidPaymentIdsInMonth(history, month)
  const isCreditCard = buildCreditCardIdCheck(cards)
  const rows: DashboardBill[] = []

  for (const payment of payments) {
    if (payment.category !== 'Fatura' && payment.category !== 'Dijital üyelik') continue
    const automatic = paymentUsesCreditCard(payment, isCreditCard)
    const match = matches.get(payment.id)
    const occurrence = paymentOccurrenceInMonth(payment, month)
    const oneTimePaid = payment.recurrence === 'none' && payment.status === 'ödendi' && payment.due_date.startsWith(`${monthKey}-`)
    const paid = !automatic && (paidIds.has(payment.id) || oneTimePaid)
    if (!occurrence && !match && !paid) continue

    const matchedHistory = match ? history.find(row => row.id === match.historyId) : undefined
    const date = occurrence ? dateInputValue(occurrence) : matchedHistory?.payment_due_date ?? payment.due_date
    const status = match?.state === 'reversed' ? 'reversed'
      : match?.state === 'matched' ? 'matched'
        : occurrence ? 'pending' : 'paid'
    rows.push({
      id: payment.id,
      title: payment.title,
      date,
      amount: match?.state === 'matched' ? match.amount : status === 'pending' ? payment.amount : null,
      estimated: status === 'pending' && payment.amount_status === 'estimated',
      status,
      automatic,
      obligation: status === 'pending' ? buildPaymentObligation(payment, date, cards) : null,
    })
  }

  rows.sort((a, b) => Number(a.status === 'paid' || a.status === 'matched') - Number(b.status === 'paid' || b.status === 'matched') || a.date.localeCompare(b.date) || a.id.localeCompare(b.id))
  const pending = rows.filter(row => row.status === 'pending')
  return {
    rows,
    pendingCount: pending.length,
    paidCount: rows.filter(row => row.status === 'paid' || row.status === 'matched').length,
    pendingTotal: sumTL(pending.map(row => row.amount)),
    hasEstimates: pending.some(row => row.estimated),
    unknownCount: pending.filter(row => row.estimated && !row.amount).length,
  }
}
