import { describe, expect, it } from 'vitest'
import { buildTransactionFingerprint, descriptionSimilarity, descriptionsProveDistinct, normalizedTransactionDescription } from './transactionFingerprint'

describe('transaction fingerprint', () => {
  it('normalizes description text deterministically', () => {
    expect(normalizedTransactionDescription('MIGROS Sanal POS / Bursa TR')).toBe('migros sanal pos bursa tr')
  })

  it('uses account, date, amount, normalized description, and type', () => {
    expect(buildTransactionFingerprint({
      accountId: 'card-1',
      date: '2026-06-15',
      amount: 520,
      description: 'Migros Sanal POS',
      type: 'posted',
    })).toBe('card-1|2026-06-15|52000|migros sanal pos|posted')
  })

  it('scores similar merchant descriptions above unrelated text', () => {
    expect(descriptionSimilarity('Migros Sanal POS', 'Migros')).toBeGreaterThan(descriptionSimilarity('Migros', 'Turk Telekom'))
  })

  it('does not treat the purchase installment suffix as merchant similarity', () => {
    expect(descriptionSimilarity(
      'HALK ELEKTRO/RITIM Peş. Taksit 3.Tk Anapara',
      'ÇİÇEK ELEKTRONİK Peş. Taksit 3.Tk Anapara',
    )).toBe(0)
    expect(descriptionSimilarity(
      'HALK ELEKTRO/RITIM Peş. Taksit 3.Tk Anapara',
      'HALK ELEKTRO/RITIM POS Peş. Taksit 3.Tk Anapara',
    )).toBe(0.75)
    expect(descriptionSimilarity('MAĞAZA Peş. Taksit 3.Tk Anapara', 'MAĞAZA')).toBe(1)
  })

  it('requires merchant evidence beyond a bare installment suffix', () => {
    expect(descriptionSimilarity('Peş. Taksit 3.Tk Anapara', 'Peş. Taksit 3.Tk Faiz')).toBe(0)
    expect(descriptionSimilarity('Peş. Taksit 3.Tk', 'MAĞAZA Peş. Taksit 3.Tk')).toBe(0)
    expect(descriptionSimilarity(null, '')).toBe(1)
    expect(descriptionSimilarity('MAĞAZA', undefined)).toBe(0)
  })

  it('preserves installment markers in the transaction fingerprint', () => {
    const input = { accountId: 'card-1', date: '2026-09-19', amount: 10000.02, type: 'posted' }
    const first = buildTransactionFingerprint({ ...input, description: 'MAĞAZA Peş. Taksit 1.Tk Anapara' })
    const second = buildTransactionFingerprint({ ...input, description: 'MAĞAZA Peş. Taksit 2.Tk Anapara' })
    expect(first).toContain('|mağaza peş taksit 1 tk anapara|')
    expect(first).not.toBe(second)
  })

  it('recognizes different installment and charge components as distinct rows', () => {
    expect(descriptionsProveDistinct(
      'MEDIA MARKT Peş. Taksit 1.Tk Anapara',
      'MEDIA MARKT Peş. Taksit 2.Tk Anapara',
    )).toBe(true)
    expect(descriptionsProveDistinct(
      'Taksit. Nakit İSTANBUL 1.Tk BSMV',
      'Taksit. Nakit İSTANBUL 1.Tk KKDF',
    )).toBe(true)
    expect(descriptionsProveDistinct('Migros Sanal POS', 'Migros')).toBe(false)
  })
})
