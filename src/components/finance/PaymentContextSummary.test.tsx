// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { BalancePrivacyProvider } from '../../hooks/useBalancePrivacy'
import { PaymentContextSummary } from './PaymentContextSummary'

vi.mock('../../app/useFinanceSnapshot', () => ({ useFinanceSnapshot: () => ({}) }))
afterEach(() => { cleanup(); localStorage.clear() })

const intent = {
  id: 'payment', sourceId: 'card', title: 'Kart', subtitle: 'Banka', date: '2026-10-30',
  kind: 'card_debt', action: 'pay_card_debt', direction: 'outflow', amount: 10000,
} as const

function summary(amount: number) {
  return <BalancePrivacyProvider><PaymentContextSummary intent={intent} amount={amount} skipAccount={false}/></BalancePrivacyProvider>
}

it('F06 · asgari, elle düzenleme, boş ve tam tutarda güncel işlemi izler', () => {
  const view = render(summary(4000))
  expect(screen.getByText(/Güncel işlem tutarı: 4.000,00/)).toBeTruthy()
  view.rerender(summary(1234.56))
  expect(screen.getByText(/Güncel işlem tutarı: 1.234,56/)).toBeTruthy()
  view.rerender(summary(0))
  expect(screen.getByText('Güncel işlem tutarı: —')).toBeTruthy()
  view.rerender(summary(10000))
  expect(screen.getByText(/Güncel işlem tutarı: 10.000,00/)).toBeTruthy()
})

it('F06 · gizli modda seçilen tutar da maskelenir', () => {
  localStorage.setItem('financeproject.balancePrivacy', 'hidden')
  render(summary(4000))
  expect(screen.getByText(/Güncel işlem tutarı: ••••/)).toBeTruthy()
})
