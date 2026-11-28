import { paymentOccurrenceIso, salaryEventDay, type RecurringPayment } from './automationRules.ts'

/** Takvim farkı UTC günleriyle; cihazın saat dilimi veya DST etkileyemez. */
export function calendarDays(from: string, to: string): number {
  return (Date.parse(`${to.slice(0, 10)}T00:00:00Z`) - Date.parse(`${from.slice(0, 10)}T00:00:00Z`)) / 86_400_000
}

export function dueReminderStage(due: string | null, today: string): 'three-days' | 'today' | 'overdue' | null {
  if (!due) return null
  const days = calendarDays(today, due)
  return days === 3 ? 'three-days' : days === 0 ? 'today' : days < 0 ? 'overdue' : null
}

/** Gerçekleşmedi hükmü değildir: 2–14 gündür beklenen banka otomatik planı. */
export function expectedPaymentDates(payment: RecurringPayment & { payment_method: string }, today: string): string[] {
  if (payment.payment_method !== 'bank_auto') return []
  const current = new Date(`${today.slice(0, 7)}-01T00:00:00Z`)
  current.setUTCMonth(current.getUTCMonth() - 1)
  return [...new Set([today.slice(0, 7), current.toISOString().slice(0, 7)])].flatMap(month => {
    const due = paymentOccurrenceIso(payment, month + '-01')
    if (!due) return []
    const elapsed = calendarDays(due, today)
    return elapsed >= 2 && elapsed <= 14 ? [due] : []
  })
}

type PaymentHistoryEvidence = { type: string; source_table: string | null; source_id: string | null; occurred_at: string; created_at: string; title: string; note: string | null; payment_due_date?: string | null }
export function paymentOccurrenceRecorded(history: PaymentHistoryEvidence[], paymentId: string, due: string): boolean {
  const rows = history.filter(row => row.type === 'payment' && row.source_table === 'payments' && row.source_id === paymentId)
    .toSorted((a, b) => a.occurred_at.localeCompare(b.occurred_at) || a.created_at.localeCompare(b.created_at))
  const stack: boolean[] = []
  for (const row of rows) {
    if (/geri al[ıi]nd[ıi]/i.test(`${row.title} ${row.note ?? ''}`)) stack.pop()
    else {
      const legacyDue = row.title.endsWith(' SMS ile eşlendi') && row.note?.includes('banka SMS hareketiyle eşlendi. Vade: ')
        ? row.note.match(/Vade: (\d{4}-\d{2}-\d{2})/)?.[1] : null
      stack.push((row.payment_due_date ?? legacyDue ?? salaryEventDay(row.occurred_at)) === due)
    }
  }
  return stack.includes(true)
}
