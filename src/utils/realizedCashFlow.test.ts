import { describe, expect, it } from 'vitest'
import type { Payment, TransactionHistory } from '../types/database'
import { buildRealizedMonthlyOutflow } from './realizedCashFlow'
import { averageMonthlyOutflow, resolveGoalTarget } from './goalTargetAnchor'

const base = { user_id: 'u', created_at: '2026-07-01T10:00:00Z', updated_at: '2026-07-01T10:00:00Z' }

function row(overrides: Partial<TransactionHistory>): TransactionHistory {
  return {
    ...base,
    id: overrides.id ?? Math.random().toString(36).slice(2),
    occurred_at: '2026-07-10T10:00:00Z',
    type: 'payment',
    title: 'Ödeme',
    amount: 100,
    source_table: 'payments',
    source_id: 'p1',
    source_event_id: null,
    note: null,
    ...overrides,
  }
}

function payment(overrides: Partial<Payment>): Payment {
  return {
    ...base,
    id: 'p1',
    title: 'Fatura',
    category: 'Fatura',
    amount: 100,
    amount_status: 'exact',
    due_date: '2026-07-10',
    status: 'ödendi',
    payment_method: 'bank_auto',
    recurrence: 'monthly',
    recurrence_day: 10,
    recurrence_end_date: null,
    auto_source_card_id: null,
    note: null,
    ...overrides,
  } as Payment
}

const JULY = new Date(2026, 6, 15)

describe('buildRealizedMonthlyOutflow', () => {
  it('keeps an expense association out of cash totals even if its plan was deleted', () => {
    const result = buildRealizedMonthlyOutflow([row({ amount: 525, matched_card_expense_id: 'e' })], [], JULY)
    expect(result.totalCash).toBe(0)
    expect(result.cardFundedBills).toBe(525)
  })
  it('kaynak tablosuna göre kart/fatura/kredi/borç kovalarına ayırır', () => {
    const result = buildRealizedMonthlyOutflow(
      [
        row({ source_table: 'card_statement_archives', source_id: 's1', amount: 80309.91, title: 'Black ekstresi ödendi' }),
        row({ source_table: 'payments', source_id: 'p1', amount: 685 }),
        row({ type: 'loan', source_table: 'loan_installments', source_id: 'l1', amount: 3000, title: 'Kredi taksiti ödendi' }),
        row({ type: 'debt', source_table: 'debts', source_id: 'd1', amount: 500, title: 'Borç kapandı', note: 'Banka hesabından ödendi.' }),
      ],
      [payment({ id: 'p1' })],
      JULY,
    )
    expect(result.cardPayments).toBe(80309.91)
    expect(result.billPayments).toBe(685)
    expect(result.loanPayments).toBe(3000)
    expect(result.debtPayments).toBe(500)
    expect(result.totalCash).toBe(84494.91)
  })

  it('kart talimatlı planlı ödeme nakit sayılmaz, ayrı kovaya gider', () => {
    const result = buildRealizedMonthlyOutflow(
      [row({ source_table: 'payments', source_id: 'p1', amount: 685 })],
      [payment({ id: 'p1', payment_method: 'bank_auto', auto_source_card_id: 'c1' })],
      JULY,
    )
    expect(result.billPayments).toBe(0)
    expect(result.cardFundedBills).toBe(685)
    expect(result.totalCash).toBe(0)
  })

  it('geri alınan ödeme orijinal tutarı netleştirir', () => {
    const result = buildRealizedMonthlyOutflow(
      [
        row({ source_table: 'payments', source_id: 'p1', amount: 685, occurred_at: '2026-07-10T10:00:00Z' }),
        row({ source_table: 'payments', source_id: 'p1', amount: 685, occurred_at: '2026-07-11T10:00:00Z', title: 'Fatura ödemesi geri alındı' }),
      ],
      [payment({ id: 'p1' })],
      JULY,
    )
    expect(result.billPayments).toBe(0)
    expect(result.totalCash).toBe(0)
  })

  it('ay dışını ve alacak tahsilatını saymaz', () => {
    const result = buildRealizedMonthlyOutflow(
      [
        row({ source_table: 'payments', source_id: 'p1', amount: 685, occurred_at: '2026-06-10T10:00:00Z' }),
        row({ type: 'debt', source_table: 'debts', source_id: 'd1', amount: 23000, title: 'Alacak kapandı', note: 'Banka hesabına tahsil edildi.' }),
      ],
      [payment({ id: 'p1' })],
      JULY,
    )
    expect(result.totalCash).toBe(0)
  })

  it('silinmiş ödeme kaydında temkinli davranıp nakit sayar', () => {
    const result = buildRealizedMonthlyOutflow(
      [row({ source_table: 'payments', source_id: 'gone', amount: 400 })],
      [],
      JULY,
    )
    expect(result.billPayments).toBe(400)
  })
})

describe('buildRealizedMonthlyOutflow — kartla ödenen manuel planlı ödeme (UX turu B4)', () => {
  it('pay_payment kart damgası taşıyan ödemeyi nakit değil kart-fonlu sayar', () => {
    const result = buildRealizedMonthlyOutflow(
      [row({ source_table: 'payments', source_id: 'p-kasko', amount: 5100, title: 'Araç kasko yenileme odendi', note: 'Bonus Gold kredi kartina harcama olarak islendi. Vade: 2026-07-28' })],
      [payment({ id: 'p-kasko', payment_method: 'manual', auto_source_card_id: null })],
      JULY,
      [],
      [{ source: 'payment_auto', source_event_id: 'payment:p-kasko:20260710100000000000', spent_at: '2026-07-10', status: 'posted' }],
    )
    expect(result.cardFundedBills).toBe(5100)
    expect(result.billPayments).toBe(0)
    expect(result.totalCash).toBe(0)
  })

  it('damga başka aya aitse (tekrarlı ödeme geçen ay kartla) bu ayki ödeme nakittir', () => {
    const result = buildRealizedMonthlyOutflow(
      [row({ source_table: 'payments', source_id: 'p-kira', amount: 22000 })],
      [payment({ id: 'p-kira', payment_method: 'manual', auto_source_card_id: null })],
      JULY,
      [],
      [{ source: 'payment_auto', source_event_id: 'payment:p-kira:20260610100000000000', spent_at: '2026-06-10', status: 'posted' }],
    )
    expect(result.billPayments).toBe(22000)
    expect(result.cardFundedBills).toBe(0)
  })

  it('iptal edilmiş kart harcaması damga sayılmaz', () => {
    const result = buildRealizedMonthlyOutflow(
      [row({ source_table: 'payments', source_id: 'p-x', amount: 700 })],
      [payment({ id: 'p-x', payment_method: 'manual', auto_source_card_id: null })],
      JULY,
      [],
      [{ source: 'payment_auto', source_event_id: 'payment:p-x:20260710100000000000', spent_at: '2026-07-10', status: 'cancelled' }],
    )
    expect(result.billPayments).toBe(700)
  })
})

describe('F03 · gerçekleşen gider hedefi', () => {
  const paid = row({ amount: 1000 })
  const statement = row({ source_table: 'card_statement_archives', source_id: 's', amount: 1000 })
  const evidence = { source: 'payment_auto' as const, source_event_id: 'payment:p1:123', spent_at: '2026-07-10', status: 'posted' as const }
  const data = {
    transactionHistory: [paid, statement], cardExpenses: [evidence],
    payments: [payment({ payment_method: 'manual' })], cards: [],
  }
  const today = new Date(2026, 7, 10)
  const goal = { target_anchor: 'expense_months' as const, target_anchor_months: 6, target_amount: 0, target_anchor_units: null }

  it('faturayı karta yazarken saymaz, ekstre ödemesini ve bağımsız nakit faturayı sayar', () => {
    const monthlyOutflow = averageMonthlyOutflow(data, today)
    expect(monthlyOutflow).toBe(buildRealizedMonthlyOutflow(data.transactionHistory, data.payments, JULY, [], data.cardExpenses).totalCash)
    expect(resolveGoalTarget(goal, { monthlyOutflow })).toMatchObject({ amount: 6000, stale: false })
    const cashBill = row({ source_id: 'cash', amount: 1000 })
    const withCash = averageMonthlyOutflow({ ...data, transactionHistory: [...data.transactionHistory, cashBill] }, today)
    expect(resolveGoalTarget(goal, { monthlyOutflow: withCash })?.amount).toBe(12000)
    const undo = row({ source_id: 'cash', title: 'Fatura ödemesi geri alındı', occurred_at: '2026-07-11T10:00:00Z' })
    expect(averageMonthlyOutflow({ ...data, transactionHistory: [...data.transactionHistory, cashBill, undo] }, today)).toBe(1000)
  })

  it('başka aya ait veya iptal edilen kanıtı kullanmaz, eksik geçmişte hedefi doğrulamaz', () => {
    expect(averageMonthlyOutflow({ ...data, cardExpenses: [{ ...evidence, spent_at: '2026-06-10' }] }, today)).toBe(2000)
    expect(averageMonthlyOutflow({ ...data, cardExpenses: [{ ...evidence, status: 'cancelled' }] }, today)).toBe(2000)
    for (const partial of [{ ...data, cardExpenses: undefined }, { ...data, transactionHistory: undefined }, { ...data, missingTables: ['card_expenses'] }]) {
      expect(resolveGoalTarget(goal, { monthlyOutflow: averageMonthlyOutflow(partial, today) })?.stale).toBe(true)
    }
  })
})
