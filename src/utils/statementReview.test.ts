import { expect, it } from 'vitest'
import { reviewStatementRows, statementBalances, statementCardCheck } from './statementReview'

const transaction = { date: '2026-05-15', amount: 2000, description: 'Amazon Peş. Taksit 3.Tk Anapara',
  isInstallment: true, installmentCount: 6, installmentNo: 3, category: 'Diğer', remainingDebt: null }
const row = { transaction, sourceEventId: 'pdf:1' }
const expense = { status: 'posted', spent_at: transaction.date, description: 'IYZICO/AMAZON', amount: 12000,
  installment_count: 6, source: 'sms', category:'Market' } as const

it('aynı kartın farklı takma adlarını ve ortak son dört haneyi ayırır', () => {
  const aliases = [{card_id:'a', last_four_digits:'1111'}, {card_id:'a', last_four_digits:'2222'}]
  expect(statementCardCheck('a', '2222', aliases)).toBe('match')
  expect(statementCardCheck('b', '2222', aliases)).toBe('mismatch')
  expect(statementCardCheck('a', '', aliases)).toBe('unknown')
  expect(statementCardCheck('a', '2222', [...aliases, {card_id:'b',last_four_digits:'2222'}])).toBe('unknown')
})

it('taksit sırasını iş yerinden ayırır, bu ayı gelecek tutara katmaz', () => {
  const [check] = reviewStatementRows([row], [expense])
  expect(check).toMatchObject({ future: 6000, needsCheck:false, reason:expect.stringContaining('planla') })
  expect(reviewStatementRows([row], [{...expense, installment_count:1}])[0]).toMatchObject({needsCheck:true, reason:expect.stringContaining('SMS')})
  for (const changed of [{status:'cancelled' as const},{description:'Amazon Prime'},{spent_at:'2026-05-16'},{amount:11999.99}]) {
    expect(reviewStatementRows([row], [{...expense,...changed}])[0].reason).toBeNull()
  }
})

it('iki yöndeki belirsizliği ve daha önce görülen belgeyi gösterir, satır atmaz', () => {
  expect(reviewStatementRows([row,row], [expense]).map(item => item.needsCheck)).toEqual([true,true])
  expect(reviewStatementRows([row], [expense,expense])[0].needsCheck).toBe(true)
  expect(reviewStatementRows([row], [{...expense, source_event_id:'pdf:1'}])[0].needsCheck).toBe(true)
})

it('önceki borç, ödemeler ve iadeleri ayırır, eksik özete onay vermez', () => {
  const parsed = {cardLastFour:'', statementDate:'2026-06-01',dueDate:'2026-06-10',totalDebt:2040, transactions:[transaction],
    adjustments:[{date:transaction.date, amount:10,category:'Diğer',description:'İade'}]}
  expect(statementBalances(parsed)).toMatchObject({net:1990, header:{checked:false}, lines:{checked:false}})
  expect(statementBalances({...parsed, previousBalance:100, payments:50, periodSpending:1990, feesAndInterest:0}))
    .toMatchObject({header:{checked:true, residualTL:0},lines:{checked:true,residualTL:0}})
})

it('yalnız tekil eşleşmede boş kategoriyi tamamlar', () => {
  expect(reviewStatementRows([row],[expense])[0].category).toBe('Market')
  expect(reviewStatementRows([row],[expense,expense])[0].category).toBeNull()
  expect(reviewStatementRows([{...row,transaction:{...transaction,category:'Ulaşım'}}],[expense])[0].category).toBeNull()
})
