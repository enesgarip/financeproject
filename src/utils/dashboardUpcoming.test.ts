import { describe, expect, it } from 'vitest'
import type { Card, CardStatementArchive, Debt, Payment } from '../types/database'
import { buildDashboardUpcomingItems } from './dashboardUpcoming'

const base = { id: 'id', user_id: 'u', created_at: '2026-06-01T00:00:00.000Z', updated_at: '2026-06-01T00:00:00.000Z' }

function card(overrides: Partial<Card>): Card {
  return {
    ...base,
    bank_name: 'Banka',
    card_name: 'Kart',
    card_type: 'kredi_karti',
    holder_name: null, account_number: null,
    limit_group_name: null,
    current_balance: 0,
    credit_limit: 10000,
    debt_amount: 0,
    statement_debt_amount: 0,
    current_period_spending: 0,
    provision_amount: 0,
    statement_day: 1,
    due_day: 10,
    note: null,
    ...overrides,
  }
}

function payment(overrides: Partial<Payment>): Payment {
  return {
    ...base,
    title: 'Fatura',
    category: 'Fatura',
    amount: 0,
    amount_status: 'exact',
    due_date: '2026-06-01',
    status: 'bekliyor',
    payment_method: 'manual',
    recurrence: 'none',
    recurrence_day: null,
    recurrence_end_date: null,
    auto_source_card_id: null,
    note: null,
    ...overrides,
  }
}

function statement(overrides: Partial<CardStatementArchive>): CardStatementArchive {
  return {
    ...base,
    card_id: 'card',
    period_year: 2026,
    period_month: 6,
    statement_date: '2026-06-01',
    due_date: '2026-06-10',
    statement_debt_amount: 0,
    current_period_spending: 0,
    total_debt_amount: 0,
    status: 'open',
    paid_at: null,
    payment_source_card_id: null,
    reconciled_bank_amount: null,
    reconciled_at: null,
    reconciliation_note: null,
    note: null,
    ...overrides,
  }
}

function debt(overrides: Partial<Debt>): Debt {
  return {
    ...base,
    person_name: 'Kisi',
    direction: 'borç_verdim',
    value_type: 'TRY',
    currency: null,
    amount: 1,
    estimated_value_try: 0,
    auto_valued: false,
    valued_at: null,
    valuation_rate: null,
    due_date: '2026-06-08',
    status: 'açık',
    note: null,
    ...overrides,
  }
}

describe('buildDashboardUpcomingItems', () => {
  it('uses obligations for dashboard outflows and lists receivables as inflow rows (UX turu B26)', () => {
    const items = buildDashboardUpcomingItems(
      {
        cards: [card({ id: 'card', statement_debt_amount: 2000 })],
        payments: [payment({ id: 'rent', title: 'Kira', amount: 5000, recurrence: 'monthly', recurrence_day: 5, due_date: '2026-01-05' })],
        loans: [],
        loanInstallments: [],
        debts: [debt({ id: 'receivable', estimated_value_try: 1000 })],
        cardInstallments: [],
        cardStatements: [statement({ id: 'statement', statement_debt_amount: 2000 })],
      },
      14,
      new Date(2026, 5, 1),
    )

    // Alacak "Ay sonuna kalan"da sayılıyordu ama listede yoktu; artık kendi
    // yönüyle (inflow) listelenir — yük satırı değil.
    expect(items.map((item) => [item.kind, item.amount, item.direction])).toEqual([
      ['payment', 5000, 'outflow'],
      ['debt', 1000, 'inflow'],
      ['card', 2000, 'outflow'],
    ])
  })

  it('keeps card automatic payments visible without cash impact', () => {
    const items = buildDashboardUpcomingItems(
      {
        cards: [card({ id: 'credit-card', bank_name: 'Banka', card_name: 'Kart' })],
        payments: [
          payment({
            id: 'icloud',
            title: 'iCloud+',
            amount: 130,
            due_date: '2026-06-11',
            payment_method: 'bank_auto',
            auto_source_card_id: 'credit-card',
          }),
        ],
        loans: [],
        loanInstallments: [],
        debts: [],
        cardInstallments: [],
        cardStatements: [],
      },
      14,
      new Date(2026, 5, 1),
    )

    expect(items).toHaveLength(1)
    expect(items[0]).toMatchObject({
      title: 'iCloud+',
      amount: 130,
      cashImpactAmount: 0,
      settlement: 'credit_card',
      kind: 'payment',
    })
  })
})

describe('Bugün ve Planım nakit vadesi', () => {
  const empty = { cards: [], payments: [], loans: [], loanInstallments: [], debts: [], cardInstallments: [], cardStatements: [] }

  it('F01 · ilk iş günündeki maaşın takvim izi kalır, ikinci nakit girişi oluşmaz', () => {
    const data = {
      ...empty,
      salaryHistory: [{ ...base, amount: 50000, title: 'Maaş', effective_date: '2026-10-01', note: null }],
      payments: [payment({ amount: 55000, due_date: '2026-11-03' })],
    }
    const read = (day: number) => buildDashboardUpcomingItems(data, 30, new Date(2026, 10, day, 12))
    const effects = (day: number) => read(day).filter(item => item.kind === 'salary').map(item => item.cashImpactAmount)
    expect(effects(1)).toEqual([50000, 50000])
    expect(effects(2)).toEqual([0, 50000])
    expect(effects(3)).toEqual([50000])
    expect(read(2)[0]).toMatchObject({ amount: 50000, obligation: { date: '2026-11-02' } })
    expect(read(2)[1]).toMatchObject({ cashImpactAmount: 55000, direction: 'outflow', obligation: { date: '2026-11-03' } })
  })

  it.each([[50000, 0.2], [50000.01, 0.4], [60000, 0.4]])('F02 · %s TL tahsis limitinde arşivli ve arşivsiz oran aynı', (credit_limit, rate) => {
    const data = { ...empty, cards: [
      card({ id: 'card', credit_limit, limit_group_name: 'Aile', statement_debt_amount: 10000 }),
      card({ id: 'shared', credit_limit: 80000, limit_group_name: 'Aile' }),
    ] }
    const from = new Date(2026, 5, 1)
    expect(buildDashboardUpcomingItems(data, 14, from)[0].obligation).toMatchObject({
      action: 'pay_card_debt', minimumPaymentBase: 10000, minimumPaymentRate: rate,
    })
    expect(buildDashboardUpcomingItems({
      ...data,
      cardStatements: [statement({ statement_debt_amount: 12000 })],
      cardStatementPayments: [{ statement_archive_id: base.id, amount: 2000 }],
    }, 14, from)[0].obligation).toMatchObject({
      action: 'pay_card_statement', minimumPaymentBase: 10000, minimumPaymentRate: rate,
    })
  })

  it('F02 · yalnız dönem içi harcamada asgari ödeme tabanı yoktur', () => {
    const data = { ...empty, cards: [card({ current_period_spending: 10000, debt_amount: 10000, credit_limit: 60000 })] }
    const items = buildDashboardUpcomingItems(data, 14, new Date(2026, 5, 1))
    expect(items).toHaveLength(1)
    expect(items[0].obligation.action).toBeNull()
    expect(items[0].obligation.minimumPaymentBase).toBeUndefined()
  })

  const from = new Date(2026, 9, 26)
  const credit = card({ id: 'card', statement_day: 27, due_day: 30, debt_amount: 5000 })
  const installment = {
    ...base, card_id: 'card', card_expense_id: null, statement_archive_id: null, due_month: '2026-10-27',
    amount: 5000, description: 'Taksit', category: 'Diğer', installment_no: 2, installment_count: 2,
    status: 'scheduled' as const, posted_at: null, paid_at: null, note: null,
  }
  const scheduled = { ...empty, cards: [credit], cardInstallments: [installment] }

  it('F05 · kesimde karta yansıyan taksit yalnız ödeme gününde nakdi azaltır, arşiv gelince tahmin kalkar', () => {
    const items = buildDashboardUpcomingItems(scheduled, 30, from)
    expect(items).toHaveLength(2)
    expect(items[0]).toMatchObject({ settlement: 'credit_card', cashImpactAmount: 0, obligation: { date: '2026-10-27' } })
    expect(items[1]).toMatchObject({ settlement: 'cash', cashImpactAmount: 5000, obligation: { date: '2026-10-30', action: null, isEstimate: true } })
    const billed = buildDashboardUpcomingItems({
      ...scheduled, cards: [{ ...credit, statement_debt_amount: 5000 }],
      cardStatements: [statement({ statement_date: '2026-10-27', due_date: '2026-10-30', statement_debt_amount: 5000 })],
      cardInstallments: [{ ...installment, status: 'posted', statement_archive_id: base.id }],
    }, 30, new Date(2026, 9, 28))
    expect(billed).toHaveLength(1)
    expect(billed[0]).toMatchObject({ cashImpactAmount: 5000, obligation: { action: 'pay_card_statement' } })
  })

  it('F05 · aynı kartın aynı vadeli taksitleri birleşir, kesim sonrası ve tarihsiz vade eklenmez', () => {
    const second = { ...installment, id: 'second', amount: 0.25 }
    const items = buildDashboardUpcomingItems({ ...scheduled, cardInstallments: [
      installment, second, { ...second, id: 'later', due_month: '2026-10-28' },
    ] }, 30, from)
    expect(items.filter(item => item.settlement === 'cash').map(item => item.cashImpactAmount)).toEqual([5000.25])
    const unknown = buildDashboardUpcomingItems({ ...scheduled, cards: [{ ...credit, due_day: null }] }, 30, from)
    expect(unknown.map(item => item.cashImpactAmount)).toEqual([0])
  })
})
