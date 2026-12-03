// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { BalancePrivacyProvider } from '../../hooks/useBalancePrivacy'
import type { Card } from '../../types/database'
import type { CategoryHistory } from '../../utils/categorySpending'
import { MonthlySpendingPanel } from './MonthlySpendingPanel'

const mocks = vi.hoisted(() => ({ query: vi.fn(), refetch: vi.fn() }))
vi.mock('../../app/useCategorySpendingHistory', () => ({ useCategorySpendingHistory: () => mocks.query() }))
const cards = [{ id: 'credit', card_type: 'kredi_karti', card_name: 'Kart' }, { id: 'bank', card_type: 'banka_karti', card_name: 'Hesap' }] as Card[]
const expense = (id: string, overrides: Partial<CategoryHistory['expenses'][number]> = {}): CategoryHistory['expenses'][number] => ({ id, card_id: 'credit', user_id: 'u', created_at: '', spent_at: '2026-11-02', statement_archive_id: null, source: null, amount: 125, description: 'Alışveriş 125,00 TL', category: 'Market', installment_count: 1, status: 'posted', ...overrides })
const history: CategoryHistory = { expenses: [expense('one'), expense('two', { card_id: 'bank', amount: 75 }), expense('old', { spent_at: '2026-10-20', amount: 450 }), expense('pending', { status: 'provision', amount: 999 })], installments: [], statements: [] }
const show = (unavailable = false) => render(<MemoryRouter><BalancePrivacyProvider><MonthlySpendingPanel cards={cards} today={new Date(2026, 10, 3)} unavailable={unavailable} /></BalancePrivacyProvider></MemoryRouter>)
beforeEach(() => { mocks.query.mockReturnValue({ data: history, isPending: false, isError: false, refetch: mocks.refetch }) })
afterEach(() => { cleanup(); localStorage.clear(); vi.clearAllMocks() })

it('takvim ayıyla banka ve kartları birleştirir; ay değişince analiz bağlantısı ve tutarlar değişir', () => {
  show()
  expect(screen.getAllByText('200,00 ₺').length).toBeGreaterThan(0)
  expect(screen.getByText(/2 kesinleşmiş işlem/)).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Ayrıntılı analiz' }).getAttribute('href')).toBe('/analiz?spendingMonth=2026-11#kategori-analizi')
  fireEvent.change(screen.getByLabelText('Harcama ayı'), { target: { value: '2026-10' } })
  expect(screen.getAllByText('450,00 ₺').length).toBeGreaterThan(0)
  expect(screen.getByRole('link', { name: 'Ayrıntılı analiz' }).getAttribute('href')).toContain('2026-10')
  expect(screen.queryAllByText('200,00 ₺')).toHaveLength(0)
})
it('beşten fazla kategoriyi açar; uzun işlem listesini aynı ayın analizine bağlar', () => {
  mocks.query.mockReturnValue({ data: { ...history, expenses: [ ...Array.from({ length: 6 }, (_, i) => expense(`market-${i}`)), ...['Fatura', 'Ulaşım', 'Sağlık', 'Alışveriş', 'Diğer'].map(category => expense(category, { category, amount: category === 'Diğer' ? 10 : 125 })) ] }, isPending: false })
  show()
  expect(screen.getByRole('link', { name: /6 işlemin tümünü/ }).getAttribute('href')).toContain('2026-11')
  fireEvent.click(screen.getByRole('button', { name: 'Diğer 1 kategoriyi göster' }))
  expect(screen.getByText('Diğer', { exact: true })).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Kategorileri daralt' }))
  expect(screen.queryByText('Diğer', { exact: true })).toBeNull()
})
it('gizlilikte tutarları, yüzdeleri, açıklamadaki parayı ve oran çubuklarını gizler', () => {
  localStorage.setItem('financeproject.balancePrivacy', 'hidden')
  const { container } = show()
  expect(container.textContent).not.toMatch(/200,00|125,00|100%/)
  expect(container.querySelector('[style*="width"]')).toBeNull()
  expect(container.textContent).toContain('••••')
})
it('yükleme, boş ay ve eski hesap verisini sıfır harcama diye sunmaz', () => {
  mocks.query.mockReturnValue({ data: undefined, isPending: true })
  const view = show()
  expect(screen.getByRole('status').textContent).toContain('yükleniyor')
  expect(screen.queryByText('0,00 ₺')).toBeNull()
  view.unmount()
  mocks.query.mockReturnValue({ data: { expenses: [], installments: [], statements: [] }, isPending: false })
  const empty = show()
  expect(screen.getByText('Bu ay için kesinleşmiş harcama kaydı yok.')).toBeTruthy()
  empty.unmount()
  show(true)
  expect(screen.getByRole('status').textContent).toContain('doğrulanamıyor')
  expect(screen.queryByText('0,00 ₺')).toBeNull()
})
it('arka plan hatasında eski toplamı gizler ve tekrar deneme sunar', () => {
  mocks.query.mockReturnValue({ data: history, isPending: false, isError: true, refetch: mocks.refetch })
  show()
  expect(screen.queryByText('200,00 ₺')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Tekrar dene' }))
  expect(mocks.refetch).toHaveBeenCalledOnce()
})
