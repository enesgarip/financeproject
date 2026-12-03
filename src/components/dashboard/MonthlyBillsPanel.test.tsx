// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, it, vi } from 'vitest'
import { BalancePrivacyProvider } from '../../hooks/useBalancePrivacy'
import type { Card, Payment, TransactionHistory } from '../../types/database'
import { MonthlyBillsPanel } from './MonthlyBillsPanel'

const today = new Date(2026, 10, 12)
const cards = [{ id: 'credit', card_name: 'Kart', card_type: 'kredi_karti' }] as Card[]
const bill = (id: string, overrides: Partial<Payment> = {}): Payment => ({ id, user_id: 'u', created_at: '', updated_at: '', title: id, category: 'Fatura', amount: 125,
  amount_status: 'exact', due_date: '2026-11-12', status: 'bekliyor', payment_method: 'manual', recurrence: 'none', recurrence_day: null, recurrence_end_date: null, auto_source_card_id: null, note: null, ...overrides })
const onPay = vi.fn()
const show = (payments: Payment[] = [], unavailable = false, history: TransactionHistory[] = []) => render(<MemoryRouter><BalancePrivacyProvider><MonthlyBillsPanel payments={payments} history={history} expenses={[]} cards={cards} today={today} unavailable={unavailable} onPay={onPay} /></BalancePrivacyProvider></MemoryRouter>)
afterEach(() => { cleanup(); localStorage.clear(); vi.clearAllMocks() })

it('manuel faturadan aynı ödeme formunu açar; kart talimatına ikinci ödeme sunmaz', () => {
  show([bill('Elektrik'), bill('İnternet', { payment_method: 'bank_auto', auto_source_card_id: 'credit', recurrence: 'monthly', recurrence_day: 12 }), bill('Su', { due_date: '2026-11-10' })])
  expect(screen.getByText('3 bekleyen')).toBeTruthy()
  expect(screen.getByText('Gecikti')).toBeTruthy()
  expect(screen.getByText('Kart talimatı')).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Ödeme kaydet — İnternet' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Ödeme kaydet — Elektrik' }))
  expect(onPay.mock.calls[0][0]).toMatchObject({ sourceId: 'Elektrik', action: 'pay_payment' })
})
it('bilinmeyen tutarı ve tahmini açıklar; listeyi dört kayıttan genişletir', () => {
  show([bill('Beklenen', { amount: 0, amount_status: 'estimated' }), ...Array.from({ length: 4 }, (_, i) => bill(`Fatura ${i}`))])
  expect(screen.getByText('Tutar bekleniyor')).toBeTruthy()
  expect(screen.getByText('1 kaydın tutarı henüz bilinmiyor.')).toBeTruthy()
  expect(screen.getByText('Bekleyen kayıtlı tutar / tahmin')).toBeTruthy()
  expect(screen.getAllByRole('listitem')).toHaveLength(4)
  fireEvent.click(screen.getByRole('button', { name: '1 kayıt daha göster' }))
  expect(screen.getAllByRole('listitem')).toHaveLength(5)
  fireEvent.click(screen.getByRole('button', { name: 'Listeyi daralt' }))
  expect(screen.getAllByRole('listitem')).toHaveLength(4)
})
it('ödenen ve eşleşen kayıtlar için kayıt kanıtını gösterir, plan tutarını gerçekleşmiş diye yazmaz', () => {
  show([bill('Manuel', { status: 'ödendi', amount: 999 }), bill('Talimat', { payment_method: 'bank_auto', auto_source_card_id: 'credit', recurrence: 'monthly', due_date: '2026-12-12', recurrence_day: 12 })], false,
    [{ id: 'receipt', type: 'payment', source_table: 'payments', source_id: 'Talimat', occurred_at: '2026-11-12T10:00:00Z', title: 'Eşleşti', amount: 150, matched_card_expense_id: 'expense', payment_due_date: '2026-11-12' } as TransactionHistory])
  expect(screen.getByText('2 ödendi / eşleşti')).toBeTruthy()
  expect(screen.getByText('Banka işlemiyle eşleşti')).toBeTruthy()
  expect(screen.getByText('Ödeme kaydedildi')).toBeTruthy()
  expect(screen.getByText('150,00 ₺')).toBeTruthy()
  expect(screen.queryByText('999,00 ₺')).toBeNull()
})
it('boş ve doğrulanamayan durumları ayırır; gizlilik metne gömülü tutarı da kapatır', () => {
  const empty = show()
  expect(screen.getByText(/Bu ay için fatura veya abonelik kaydı bulunmuyor/)).toBeTruthy()
  empty.unmount()
  const error = show([bill('Elektrik')], true)
  expect(screen.getByRole('status').textContent).toContain('doğrulanamadı')
  expect(screen.queryByText('1 bekleyen')).toBeNull()
  error.unmount()
  localStorage.setItem('financeproject.balancePrivacy', 'hidden')
  const { container } = show([bill('Elektrik 125,00 TL')])
  expect(container.textContent).not.toContain('125,00')
})
