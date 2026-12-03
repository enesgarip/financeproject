import { describe, expect, it } from 'vitest'
import type { Card, CardExpense, Payment, TransactionHistory } from '../types/database'
import { buildDashboardBills } from './dashboardBills'

const today = new Date(2026, 10, 12)
const cards = [{ id: 'credit', card_type: 'kredi_karti' }, { id: 'bank', card_type: 'banka_karti' }] as Card[]
const payment = (overrides: Partial<Payment> = {}): Payment => ({
  id: 'bill', user_id: 'u', created_at: '', updated_at: '', title: 'Elektrik', category: 'Fatura', amount: 500,
  amount_status: 'exact', due_date: '2026-11-15', status: 'bekliyor', payment_method: 'manual', recurrence: 'monthly',
  recurrence_day: 15, recurrence_end_date: null, auto_source_card_id: null, note: null, ...overrides,
})
const receipt = (overrides: Partial<TransactionHistory> = {}): TransactionHistory => ({
  id: 'receipt', user_id: 'u', created_at: '', updated_at: '', occurred_at: '2026-11-10T12:00:00Z', type: 'payment',
  title: 'Elektrik ödendi', amount: 450, source_table: 'payments', source_id: 'bill', source_event_id: null, note: null, ...overrides,
})
const build = (payments: Payment[], history: TransactionHistory[] = [], expenses: CardExpense[] = []) => buildDashboardBills(payments, history, expenses, cards, today)

describe('Özet fatura takibi', () => {
  it('yalnız cari ayın fatura/üyeliklerini listeler ve kuruşla toplar', () => {
    const model = build([
      payment({ amount: 0.1 }), payment({ id: 'digital', category: 'Dijital üyelik', amount: 0.2, due_date: '2026-11-13', recurrence_day: 13 }),
      payment({ id: 'rent', category: 'Kira / aidat' }), payment({ id: 'future', due_date: '2026-12-15' }),
      payment({ id: 'ended', recurrence_end_date: '2026-10-15' }),
    ])
    expect(model.rows.map(row => row.id)).toEqual(['digital', 'bill'])
    expect(model.pendingTotal).toBe(0.3)
    expect(model.pendingCount).toBe(2)
    expect(model.paidCount).toBe(0)
    expect(model.rows[0].obligation?.action).toBe('pay_payment')
  })
  it('manuel ödeme ilerleyince gerçek geçmişten ödendi gösterir, yeni plan tutarını gerçekleşmiş gibi sunmaz', () => {
    const model = build([payment({ due_date: '2026-12-15', amount: 900 })], [receipt()])
    expect(model.paidCount).toBe(1)
    expect(model.rows[0]).toMatchObject({ status: 'paid', amount: null, obligation: null })
    expect(model.pendingTotal).toBe(0)
  })
  it('tek seferlik ödenmiş kayıt ve üyeliği tanır; başka ayın ödendi durumu taşınmaz', () => {
    const model = build([
      payment({ recurrence: 'none', status: 'ödendi' }),
      payment({ id: 'past', recurrence: 'none', status: 'ödendi', due_date: '2026-10-15' }),
      payment({ id: 'subscription', category: 'Dijital üyelik', due_date: '2026-11-13' }),
    ])
    expect(model.rows.map(row => row.status)).toEqual(['pending', 'paid'])
    expect(model.paidCount).toBe(1)
  })
  it('kart talimatında kayıt ayını değil vade ayındaki eşleşme kanıtını kullanır', () => {
    const auto = payment({ payment_method: 'bank_auto', auto_source_card_id: 'credit', due_date: '2026-12-15' })
    expect(build([auto], [receipt({ payment_due_date: '2026-10-15', matched_card_expense_id: 'expense' })]).rows).toEqual([])
    const model = build([auto], [receipt({ payment_due_date: '2026-11-15', matched_card_expense_id: 'expense' })])
    expect(model.rows[0]).toMatchObject({ status: 'matched', amount: 450, date: '2026-11-15', estimated: false, obligation: null })
    expect(model.paidCount).toBe(1)
  })
  it('iptal edilmiş eşleşmeyi ödendi saymaz ve ikinci ödeme eylemi üretmez', () => {
    const model = build([payment({ payment_method: 'bank_auto', auto_source_card_id: 'credit', due_date: '2026-12-15' })],
      [receipt({ payment_due_date: '2026-11-15', matched_card_expense_id: 'expense' })], [{ id: 'expense', status: 'cancelled' } as CardExpense])
    expect(model.rows[0]).toMatchObject({ status: 'reversed', amount: null, obligation: null })
    expect(model.paidCount).toBe(0)
  })
  it('kredi kartı talimatı manuel ödenmez; banka hesabına bağlı eski talimat mevcut ödeme yolunu korur', () => {
    const model = build([
      payment({ payment_method: 'bank_auto', auto_source_card_id: 'credit' }),
      payment({ id: 'bank-bill', payment_method: 'bank_auto', auto_source_card_id: 'bank' }),
    ])
    expect(model.rows.find(row => row.id === 'bill')).toMatchObject({ automatic: true, obligation: { action: null, cashImpactAmount: 0 } })
    expect(model.rows.find(row => row.id === 'bank-bill')).toMatchObject({ automatic: false, obligation: { action: 'pay_payment', cashImpactAmount: 500 } })
  })
  it('tutarı beklenen ve tahmini planı kesin toplam/ödeme kanıtı gibi sunmaz', () => {
    const model = build([payment({ amount: 0, amount_status: 'estimated' }), payment({ id: 'estimate', amount: 750, amount_status: 'estimated' })])
    expect(model).toMatchObject({ pendingCount: 2, pendingTotal: 750, hasEstimates: true, unknownCount: 1 })
  })
  it('geri alınmış manuel ödemeyi ödendi saymaz; boş veride kayıt üretmez', () => {
    expect(build([payment({ due_date: '2026-12-15' })], [receipt(), receipt({ id: 'undo', occurred_at: '2026-11-11T12:00:00Z', title: 'Ödeme geri alındı' })]).paidCount).toBe(0)
    expect(build([])).toMatchObject({ rows: [], pendingCount: 0, paidCount: 0, pendingTotal: 0, hasEstimates: false, unknownCount: 0 })
  })
})
