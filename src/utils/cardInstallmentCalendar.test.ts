import { describe, expect, it } from 'vitest'
import type { Card, CardInstallment } from '../types/database'
import { buildCardInstallmentCalendar, buildCardInstallmentTotalsByCard, buildUpcomingInstallmentPlans, installmentProgress, isInstallmentSettled } from './cardInstallmentCalendar'

const base = { id: 'id', user_id: 'u', created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z' }

function makeCard(overrides: Partial<Card> = {}): Card {
  return {
    ...base,
    bank_name: 'Test Bank',
    card_name: 'Test Card',
    card_type: 'kredi_karti',
    credit_limit: 10000,
    debt_amount: 0,
    statement_debt_amount: 0,
    current_period_spending: 0,
    provision_amount: 0,
    current_balance: 0,
    statement_day: 1,
    due_day: 10,
    color: null,
    limit_group_name: null,
    ...overrides,
  } as Card
}

function makeInstallment(overrides: Partial<CardInstallment> = {}): CardInstallment {
  return {
    ...base,
    card_id: 'card-1',
    card_expense_id: 'expense-1',
    description: 'Test Taksit',
    category: 'Genel',
    installment_no: 1,
    installment_count: 3,
    amount: 100,
    due_month: '2026-06-01',
    status: 'scheduled',
    posted_at: null,
    ...overrides,
  } as CardInstallment
}

describe('buildCardInstallmentCalendar', () => {
  it('alışveriş dökümü yalnız gelecek satırları kuruş hassasiyetinde toplar, aynı açıklamalı alışverişleri ayırır', () => {
    const plans = buildUpcomingInstallmentPlans([
      makeInstallment({ id: 'i1', amount: 10.01, due_month: '2026-08-01' }),
      makeInstallment({ id: 'i2', amount: 20.02, due_month: '2026-07-01' }),
      makeInstallment({ id: 'old', amount: 500, status: 'posted' }),
      makeInstallment({ id: 'paid', amount: 500, status: 'paid' }),
      makeInstallment({ id: 'other', card_expense_id: 'expense-2', amount: 5 }),
      makeInstallment({ id: 'legacy-1', card_expense_id: null, amount: 1 }),
      makeInstallment({ id: 'legacy-2', card_expense_id: null, amount: 1 }),
    ])
    expect(plans).toHaveLength(4)
    expect(plans[0].total).toBe(30.03)
    expect(plans[0].items.map((item) => item.id)).toEqual(['i2', 'i1'])
  })
  it('returns empty rows for months with no installments', () => {
    const result = buildCardInstallmentCalendar([], [], 3)
    expect(result).toHaveLength(3)
    expect(result.every((month) => month.rows.length === 0 && month.total === 0)).toBe(true)
  })

  it('groups installments by card within a month', () => {
    const cards = [
      makeCard({ id: 'card-1' }),
      makeCard({ id: 'card-2', bank_name: 'Diğer Bank' }),
    ]

    const now = new Date()
    const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`

    const installments = [
      makeInstallment({ id: 'i1', card_id: 'card-1', amount: 100, due_month: currentMonth }),
      makeInstallment({ id: 'i2', card_id: 'card-1', amount: 200, due_month: currentMonth }),
      makeInstallment({ id: 'i3', card_id: 'card-2', amount: 150, due_month: currentMonth }),
    ]

    const result = buildCardInstallmentCalendar(installments, cards, 2)
    const firstMonth = result[0]

    expect(firstMonth.rows).toHaveLength(2)
    expect(firstMonth.total).toBe(450)

    const card1Row = firstMonth.rows.find((r) => r.cardId === 'card-1')!
    expect(card1Row.amount).toBe(300)
    expect(card1Row.count).toBe(2)

    const card2Row = firstMonth.rows.find((r) => r.cardId === 'card-2')!
    expect(card2Row.amount).toBe(150)
    expect(card2Row.count).toBe(1)
  })

  it('excludes paid and posted installments (only scheduled = gelecek yük)', () => {
    const cards = [makeCard({ id: 'card-1' })]
    const now = new Date()
    const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`

    const installments = [
      makeInstallment({ id: 'i1', card_id: 'card-1', amount: 100, due_month: currentMonth, status: 'paid' }),
      // 'posted' zaten kart borcunda; takvime katılmamalı (aksi halde çift sayım).
      makeInstallment({ id: 'i2', card_id: 'card-1', amount: 300, due_month: currentMonth, status: 'posted' }),
      makeInstallment({ id: 'i3', card_id: 'card-1', amount: 200, due_month: currentMonth, status: 'scheduled' }),
    ]

    const result = buildCardInstallmentCalendar(installments, cards, 1)
    expect(result[0].total).toBe(200)
    expect(result[0].rows[0].count).toBe(1)
  })

  it('sorts rows by amount descending', () => {
    const cards = [
      makeCard({ id: 'card-1' }),
      makeCard({ id: 'card-2', bank_name: 'Büyük Bank' }),
    ]
    const now = new Date()
    const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`

    const installments = [
      makeInstallment({ id: 'i1', card_id: 'card-1', amount: 50, due_month: currentMonth }),
      makeInstallment({ id: 'i2', card_id: 'card-2', amount: 500, due_month: currentMonth }),
    ]

    const result = buildCardInstallmentCalendar(installments, cards, 1)
    expect(result[0].rows[0].cardId).toBe('card-2')
    expect(result[0].rows[1].cardId).toBe('card-1')
  })
})

describe('buildCardInstallmentTotalsByCard', () => {
  it('groups scheduled installments by card and returns a grand total', () => {
    const cards = [
      makeCard({ id: 'card-1' }),
      makeCard({ id: 'card-2', bank_name: 'Diger Bank', card_name: 'Bonus' }),
    ]
    const installments = [
      makeInstallment({ id: 'i1', card_id: 'card-1', amount: 100, status: 'scheduled' }),
      makeInstallment({ id: 'i2', card_id: 'card-1', amount: 125.25, status: 'posted' }),
      makeInstallment({ id: 'i3', card_id: 'card-2', amount: 300, status: 'scheduled' }),
      makeInstallment({ id: 'i4', card_id: 'card-2', amount: 900, status: 'paid' }),
    ]

    const result = buildCardInstallmentTotalsByCard(installments, cards)

    expect(result.total).toBe(400)
    expect(result.rows).toHaveLength(2)
    expect(result.rows[0]).toMatchObject({ cardId: 'card-2', amount: 300, count: 1 })
    expect(result.rows[1]).toMatchObject({ cardId: 'card-1', amount: 100, count: 1 })
  })

  it('returns empty rows when all installments are already consumed', () => {
    const result = buildCardInstallmentTotalsByCard([
      makeInstallment({ id: 'i1', amount: 100, status: 'paid' }),
      makeInstallment({ id: 'i2', amount: 125, status: 'posted' }),
    ], [makeCard({ id: 'card-1' })])

    expect(result.total).toBe(0)
    expect(result.rows).toEqual([])
  })
})

// F1/T3: ekstre ödemesi taksit satırına dokunmaz; ödenmişlik kanıttan türetilir.
describe('isInstallmentSettled', () => {
  it('treats an explicit paid row as settled', () => {
    expect(isInstallmentSettled({ status: 'paid' })).toBe(true)
  })

  it('treats a current-settlement-linked row as settled (erken tam ödeme)', () => {
    expect(isInstallmentSettled({ status: 'posted', current_settlement_id: 'cs-1' })).toBe(true)
  })

  it('treats a row linked to a PAID statement archive as settled (banka modeli)', () => {
    expect(isInstallmentSettled({ status: 'posted', statement_archive: { status: 'paid' } })).toBe(true)
  })

  it('keeps a row on an OPEN statement archive unsettled', () => {
    expect(isInstallmentSettled({ status: 'posted', statement_archive: { status: 'open' } })).toBe(false)
  })

  it('keeps scheduled and unarchived posted rows unsettled', () => {
    expect(isInstallmentSettled({ status: 'scheduled' })).toBe(false)
    expect(isInstallmentSettled({ status: 'posted', statement_archive: null })).toBe(false)
  })
})

describe('installmentProgress', () => {
  const note = '2/3 taksit ekstre öncesinde tamamlandı'
  const last = makeInstallment({installment_no:3, status:'paid'})
  it('ayrı ödeme kanıtı yoksa devir notunu ödeme saymaz', () => {
    expect(installmentProgress(3,note,[last])).toEqual({historical:2,paid:1,missing:0,invalid:false,completed:true})
    expect(installmentProgress(3,note,[last,{...last,installment_no:1}])).toMatchObject({historical:1,paid:2})
  })
  it('eksik veya tekrarlı taksiti bitmiş göstermez', () => {
    expect(installmentProgress(3,null,[last])).toMatchObject({missing:2,completed:false})
    expect(installmentProgress(3,note,[last,last])).toMatchObject({invalid:true,completed:false})
  })
})
