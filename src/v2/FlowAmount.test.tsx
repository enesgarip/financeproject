// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { BalancePrivacyProvider } from '../hooks/useBalancePrivacy'
import { FlowAmount } from './FlowAmount'

afterEach(cleanup)
it('kart borcu değişimini nakit hareketinden ayırır, nötr tutara yön vermez',()=>{
  const { container } = render(<BalancePrivacyProvider>
    <FlowAmount value={10} flow="inflow" ledger/>
    <FlowAmount value={10} flow="outflow" ledger/>
    <FlowAmount value={10} flow="card"/>
    <FlowAmount value={10} flow="neutral"/>
  </BalancePrivacyProvider>)
  const rows = Array.from(container.querySelectorAll('strong'), el=>el.textContent)
  expect(rows[0]).toMatch(/^Borç azaldı−/)
  expect(rows[1]).toMatch(/^Borç arttı\+/)
  expect(rows[2]).toContain('Karta yansır')
  expect(rows[2]).not.toMatch(/[+−]/)
  expect(rows[3]).not.toMatch(/Giriş|Çıkış|[+−]/)
})
