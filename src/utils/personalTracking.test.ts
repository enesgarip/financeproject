import { describe, expect, it } from 'vitest'
import { paidTrackingAmount, summarizePersonalTracking } from './personalTracking'

describe('summarizePersonalTracking', () => {
  it('kişileri ayrı toplar; kuruşları ve Türkçe ad sırasını korur', () => {
    expect(summarizePersonalTracking([
      { person_name: 'Zeynep', amount: 2500 },
      { person_name: 'Ali', amount: 0.1 },
      { person_name: 'Ali', amount: 0.2 },
    ])).toEqual([
      { personName: 'Ali', count: 2, total: 0.3 },
      { personName: 'Zeynep', count: 1, total: 2500 },
    ])
  })

  it('boşluk ve Türkçe büyük/küçük harf farkı aynı kişinin toplamını bölmez', () => {
    expect(summarizePersonalTracking([
      { person_name: '  İPEK   IŞIK ', amount: 100.01 },
      { person_name: 'ipek ışık', amount: 200.02 },
    ])).toEqual([{ personName: 'İPEK IŞIK', count: 2, total: 300.03 }])
  })

  it('boş listede kişi veya tutar uydurmaz', () => {
    expect(summarizePersonalTracking([])).toEqual([])
  })
})

describe('paidTrackingAmount', () => {
  it('manuel tutarı korur; bağlı kartta yalnız ödenmiş ekstreleri kuruş hassasiyetiyle toplar', () => {
    const archives = [
      { card_id: 'c1', status: 'paid' as const, statement_debt_amount: 0.1 },
      { card_id: 'c1', status: 'paid' as const, statement_debt_amount: 0.2 },
      { card_id: 'c1', status: 'open' as const, statement_debt_amount: 500 },
      { card_id: 'c2', status: 'paid' as const, statement_debt_amount: 999 },
    ]
    expect(paidTrackingAmount({ amount: 45 }, archives)).toBe(45)
    expect(paidTrackingAmount({ amount: 45, linked_card_id: 'c1' }, archives)).toBe(0.3)
    expect(paidTrackingAmount({ amount: 45, linked_card_id: 'c3' }, archives)).toBe(0)
  })
})
