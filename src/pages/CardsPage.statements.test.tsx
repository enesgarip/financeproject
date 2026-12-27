// @vitest-environment happy-dom

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Card, CardExpense } from '../types/database'

vi.mock('../hooks/useBalancePrivacy', () => ({
  useBalancePrivacy: () => ({ maskText: (text: string) => text, formatAmount: (value: number) => `${value.toFixed(2)} TL` }),
}))

import { ProvisionPanel } from './CardsPage.statements'

afterEach(cleanup)

function card(id: string, bankName: string, cardName: string): Card {
  return {
    id, user_id: 'u1', bank_name: bankName, card_name: cardName,
    holder_name: null, account_number: null, iban: null, card_type: 'kredi_karti',
    limit_group_name: null, credit_limit: 10_000, debt_amount: 0,
    statement_debt_amount: 0, current_period_spending: 0, provision_amount: 0,
    current_balance: 0, statement_day: 1, due_day: 10, note: null,
    created_at: '2026-01-01', updated_at: '2026-01-01',
  }
}

function provision(id: string, cardId: string, description: string, amount: number): CardExpense {
  return {
    id, user_id: 'u1', card_id: cardId, statement_archive_id: null,
    current_settlement_id: null, spent_at: '2026-09-18', amount, description,
    category: 'Diğer', installment_count: 1, installment_amount: amount,
    status: 'provision', posted_at: null, note: null,
    transaction_fingerprint: null, source: 'manual', source_event_id: null,
    created_at: '2026-09-18', updated_at: '2026-09-18',
  }
}

describe('ProvisionPanel kart filtresi', () => {
  it('listeyi, toplamı ve toplu aktarmayı seçili kartla sınırlar', () => {
    const firstCard = card('c1', 'Banka A', 'Kart A')
    const secondCard = card('c2', 'Banka B', 'Kart B')
    const firstProvision = provision('p1', firstCard.id, 'Market', 100)
    const secondProvision = provision('p2', secondCard.id, 'Akaryakıt', 250)
    const onPostAll = vi.fn()

    render(
      <ProvisionPanel
        rows={[firstCard, secondCard]}
        provisions={[firstProvision, secondProvision]}
        loading={false}
        actionId={null}
        onPost={vi.fn()}
        onPostAll={onPostAll}
        onCancel={vi.fn()}
        onSetInstallments={vi.fn()}
        onImportStatement={vi.fn()}
      />,
    )

    expect(screen.getByText('350.00 TL')).toBeTruthy()
    fireEvent.change(screen.getByLabelText('Provizyonları karta göre filtrele'), { target: { value: secondCard.id } })

    expect(screen.queryByText('Market')).toBeNull()
    expect(screen.getByText('Akaryakıt')).toBeTruthy()
    expect(screen.getAllByText('250.00 TL')).toHaveLength(2)

    fireEvent.click(screen.getByRole('button', { name: 'Tümünü aktar' }))
    expect(onPostAll).toHaveBeenCalledWith([secondProvision])
  })

  it('kesilmiş açık ekstre dönemindeki provizyonu kesinleştirmeye kapatır', () => {
    const selectedCard = card('c1', 'Banka A', 'Kart A')
    const oldProvision = provision('p1', selectedCard.id, 'Market', 100)
    const newProvision = { ...provision('p2', selectedCard.id, 'Akaryakıt', 250), spent_at: '2026-09-20' }
    const onPostAll = vi.fn()
    const onImportStatement = vi.fn()

    render(
      <ProvisionPanel
        rows={[selectedCard]}
        provisions={[oldProvision, newProvision]}
        statements={[{
          id: 's1', user_id: 'u1', card_id: selectedCard.id,
          statement_date: '2026-09-18', due_date: '2026-09-28', period_year: 2026, period_month: 9,
          statement_debt_amount: 100, current_period_spending: 0, total_debt_amount: 100,
          status: 'open', paid_at: null, payment_source_card_id: null,
          reconciled_bank_amount: null, reconciled_at: null, reconciliation_note: null, note: null,
          created_at: '2026-09-19', updated_at: '2026-09-19',
        }]}
        loading={false}
        actionId={null}
        onPost={vi.fn()}
        onPostAll={onPostAll}
        onCancel={vi.fn()}
        onSetInstallments={vi.fn()}
        onImportStatement={onImportStatement}
      />,
    )

    expect(screen.getByText('Ekstre içe aktarma bekleniyor')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Kesinleştirme kapalı' })).toHaveProperty('disabled', true)
    fireEvent.click(screen.getByRole('button', { name: 'Uygunları aktar (1)' }))
    expect(onPostAll).toHaveBeenCalledWith([newProvision])
    fireEvent.click(screen.getByRole('button', { name: 'Ekstreyi içe aktar' }))
    expect(onImportStatement).toHaveBeenCalledWith(selectedCard)
  })
})

it('eşleşen provizyonu ayırır ve iki benzer kaydı da toplu aktarım dışında tutar', () => {
  const entries = [provision('a', 'c', 'Market', 100), provision('b', 'c', ' MARKET ', 100), provision('d', 'c', 'Taksi', 80)]
  const post = vi.fn()
  render(<ProvisionPanel rows={[card('c', 'Banka', 'Kart')]} provisions={entries} matches={new Set(['a'])}
    loading={false} actionId={null} onPost={vi.fn()} onPostAll={post} onCancel={vi.fn()}
    onSetInstallments={vi.fn()} onImportStatement={vi.fn()} />)
  fireEvent.click(screen.getByText('Uygunları aktar (1)'))
  expect(post).toHaveBeenCalledWith([entries[2]])
  fireEvent.click(screen.getByText('Eşleşen (1)'))
  expect(screen.queryByText('Taksi')).toBeNull()
  expect(screen.getByText('Ödemeyle eşleşti')).toBeTruthy()
  fireEvent.click(screen.getByText('Olası tekrar (2)'))
  expect(screen.getAllByText('Olası tekrar')).toHaveLength(2)
})
