import { planReviews, recurringReviews, statementBreakdowns } from './reliability'
import { describe, expect, it } from 'vitest'
import type { FinanceSnapshot } from '../data/repositories/financeSnapshotRepo'
import type { ActivityReview, ActivityTrackingContext, RefundTracking, ReviewItem } from '../types/activityTracking'
import type { AccountLedger, Card, CardExpense, CardInstallment, CardLedger, CardStatementArchive, Debt, Payment, TransactionHistory } from '../types/database'
import { monthlyReview, driftCandidates, balanceExplanations, buildActivityReviewItems, expenseStory, recentActivity, refundCandidates, reviewIsHidden, weeklyFingerprint, weeklyTrackingKey } from './activityTracking'
import { dueReminderStage, expectedPaymentDates, paymentOccurrenceRecorded } from '../../supabase/functions/_shared/trackingRules'

const stamp = '2026-11-28T09:00:00Z'
const base = { id: 'row', user_id: 'u', created_at: stamp, updated_at: stamp, note: null }
const expense = { ...base, id: 'e', card_id: 'cc', spent_at: '2026-11-25', amount: 100, description: 'Test', category: 'Diğer', installment_count: 1, status: 'posted', source: 'sms', statement_archive_id: null } as CardExpense
const bank = { ...base, id: 'bank', card_name: 'Hesap', card_type: 'banka_karti', current_balance: 900 } as Card
const payment = { ...base, id: 'p', title: 'Aidat', amount: 100, auto_source_card_id: 'cc', due_date: '2026-10-25', status: 'bekliyor', payment_method: 'bank_auto', recurrence: 'monthly', recurrence_day: 25, recurrence_end_date: null } as Payment
const history = { ...base, id: 'h', type: 'payment', source_table: 'payments', source_id: 'p', occurred_at: stamp, title: 'Ödendi', amount: 100, payment_due_date: '2026-11-25' } as TransactionHistory
const refund = { ...base, id: 'r', expense_id: 'e', expected_amount: 100, expected_by: '2026-12-01', status: 'waiting', matched_kind: null, matched_id: null } as RefundTracking
const account = { ...base, id: 'a', card_id: 'bank', occurred_at: stamp, kind: 'deposit', amount_kurus: 10000 } as AccountLedger
const credit = { ...base, id: 'c', card_id: 'cc', occurred_at: stamp, kind: 'credit', amount_kurus: -10000 } as CardLedger
function snapshot(overrides: Partial<FinanceSnapshot> = {}): FinanceSnapshot {
  return { assets: [], cards: [], loans: [], loanInstallments: [], debts: [], payments: [], salaryHistory: [], transactionHistory: [], budgets: [], cardExpenses: [], cardInstallments: [], cardStatements: [], cardStatementPayments: [], savingsGoals: [], savingsGoalComponents: [], savingsGoalSources: [], accountReconciliations: [], missingTables: [], ...overrides }
}
function context(overrides: Partial<ActivityTrackingContext> = {}): ActivityTrackingContext {
  return { read_at: '2026-11-28T12:00:00Z', ledger_since: '2026-08-30T00:00:00Z', checkpoint: { ...base, seen_at: '2026-11-27T12:00:00Z', balances: { bank: 1000 } }, balances: { bank: 900 }, reviews: [], refunds: [], account_events: [], card_credits: [], recent_expenses: [], recent_history: [], sms_errors: [], ...overrides }
}

describe('İnceleme ve haftalık ilerleme', () => {
  const item = { key: 'category:e', fingerprint: 'v1' }
  const review = { ...base, item_key: item.key, fingerprint: 'v1', status: 'reviewed', snoozed_until: null } as ActivityReview
  it('aynı kanıt saklanır; değişen kanıt ve yeniden açılan konu görünür', () => {
    expect(reviewIsHidden(item, [review], new Date(stamp))).toBe(true)
    expect(reviewIsHidden({ ...item, fingerprint: 'v2' }, [review], new Date(stamp))).toBe(false)
    expect(reviewIsHidden(item, [{ ...review, status: 'open' }], new Date(stamp))).toBe(false)
    expect(reviewIsHidden(item, [{ ...review, status: 'resolved' }], new Date(stamp))).toBe(true)
  })
  it('erteleme tam bitiş anında açılır', () => {
    const snoozed = { ...review, status: 'snoozed' as const, snoozed_until: stamp }
    expect(reviewIsHidden(item, [snoozed], new Date('2026-11-28T08:59:59Z'))).toBe(true)
    expect(reviewIsHidden(item, [snoozed], new Date(stamp))).toBe(false)
  })
  it('hafta İstanbul pazartesisidir; yeni kanıt yalnız ilgili adımı açar', () => {
    expect(weeklyTrackingKey('2026-11-29')).toBe('2026-11-23')
    expect(weeklyTrackingKey('2026-11-30')).toBe('2026-11-30')
    const rows = [{ ...item, group: 'movements' }, { key: 'due:d', fingerprint: 'a', group: 'dues' }] as ReviewItem[]
    expect(weeklyFingerprint(rows, 'dues')).toBe(weeklyFingerprint(rows.toReversed(), 'dues'))
    expect(weeklyFingerprint(rows, 'dues')).toBe(weeklyFingerprint([{ ...rows[0], fingerprint: 'new' }, rows[1]], 'dues'))
    expect(weeklyFingerprint(rows, 'movements')).not.toBe(weeklyFingerprint([{ ...rows[0], fingerprint: 'new' }], 'movements'))
  })
})

describe('Yeni hareketler ve bakiye açıklaması', () => {
  it('geri tarihli eklenen kayıt görünür; gelecek okuma ve iptal sayılmaz', () => {
    const result = recentActivity(context({ recent_expenses: [expense, { ...expense, id: 'cancel', status: 'cancelled' }, { ...expense, id: 'future', created_at: '2026-11-29T00:00:00Z' }], recent_history: [history, { ...history, id: 'linked', matched_card_expense_id: 'e' }], account_events: [account] }))
    expect(result.expenses.map(row => row.id)).toEqual(['e'])
    expect(result.history).toEqual([history])
    expect(result.accountEvents).toEqual([account])
    expect(recentActivity(context({ checkpoint: null, recent_expenses: [expense] })).expenses).toEqual([])
  })
  it('işaretli kuruşlarla tam açıklar, geçmiş kaydını tekrar toplamaz', () => {
    const ctx = context({ account_events: [{ ...account, amount_kurus: -10000 }], recent_history: [history] })
    expect(balanceExplanations(ctx)[0]).toMatchObject({ change: -100, recorded: -100, unexplained: 0 })
    expect(balanceExplanations({ ...ctx, balances: { bank: 850 } })[0].unexplained).toBe(-50)
    expect(balanceExplanations(context({ checkpoint: { ...base, seen_at: '2026-01-01T00:00:00Z', balances: { bank: 0 } } }))).toEqual([])
  })
})

describe('İade kanıtı ve işlem hikâyesi', () => {
  it('açılış, yanlış kart, önceki tarih ve kullanılmış kanıt önerilmez', () => {
    const ctx = context({ refunds: [refund], account_events: [account, { ...account, id: 'opening', kind: 'opening' }, { ...account, id: 'old', occurred_at: '2026-11-24T10:00:00Z' }], card_credits: [credit, { ...credit, id: 'other', card_id: 'other' }] })
    expect(refundCandidates(refund, expense, ctx).map(row => row.id)).toEqual(['a', 'c'])
    expect(refundCandidates(refund, expense, { ...ctx, refunds: [{ ...refund, id: 'used', status: 'matched', matched_id: 'a', matched_kind: 'account' }] }).map(row => row.id)).toEqual(['c'])
    expect(refundCandidates({ ...refund, expected_amount: 99.99 }, expense, ctx)).toEqual([])
    expect(refundCandidates(refund, undefined, ctx)).toEqual([])
    expect(refundCandidates({ ...refund, status: 'cancelled' }, expense, ctx)).toEqual([])
  })
  it('plan eşleşmesi kart ekstresinin ödendiği iddiasına dönüşmez, geri alma görünür', () => {
    const linked = { ...history, matched_card_expense_id: 'e' }
    expect(expenseStory(expense, snapshot({ transactionHistory: [linked] })).join(' ')).toContain('ödendiği anlamına gelmez')
    expect(expenseStory(expense, snapshot({ transactionHistory: [linked, { ...history, id: 'undo', title: 'Ödeme geri alındı', occurred_at: '2026-11-28T10:00:00Z' }] })).join(' ')).not.toContain('bağlantı mevcut')
    const statement = { ...base, id: 's', statement_date: '2026-11-27', statement_debt_amount: 100, status: 'open', reconciled_at: stamp, reconciled_bank_amount: 100 } as CardStatementArchive
    expect(expenseStory({ ...expense, statement_archive_id: 's' }, snapshot({ cardStatements: [statement], cardStatementPayments: [{ ...base, statement_archive_id: 's', amount: 40 } as never] })).join(' ')).toContain('tek tek satır doğrulaması değildir')
  })
})

describe('Gerçek vade ve beklenen hareket', () => {
  it('kısmi ödeme sonrası yalnız kalan ekstreyi gösterir; vadesiz ve döviz borcuna TL uydurmaz', () => {
    const statement = { ...base, id: 's', card_id: 'cc', due_date: '2026-11-28', statement_debt_amount: 100, status: 'open' } as CardStatementArchive
    const debt = { ...base, id: 'd', person_name: 'Test', direction: 'borç_aldım', due_date: '2026-11-27', value_type: 'doviz', amount: 20, status: 'açık' } as Debt
    const data = snapshot({ cards: [bank], cardStatements: [statement], cardStatementPayments: [{ ...base, statement_archive_id: 's', amount: 40 } as never], debts: [debt, { ...debt, id: 'undated', due_date: null }] })
    const items = buildActivityReviewItems(data, context(), [], '2026-11-28')
    expect(items.find(row => row.key === 'due:statement:s')?.amount).toBe(60)
    expect(items.find(row => row.key === 'due:debt:d')?.amount).toBeUndefined()
    expect(items.some(row => row.key.includes('undated'))).toBe(false)
    expect(buildActivityReviewItems({ ...data, cardStatementPayments: [{ ...base, statement_archive_id: 's', amount: 100 } as never] }, context(), [], '2026-11-28').some(row => row.key === 'due:statement:s')).toBe(false)
  })
  it('eksik hareket yalnız banka otomatik planına, güncel oluşuma ve yeterli gecikmeye aittir', () => {
    expect(expectedPaymentDates(payment, '2026-11-28')).toEqual(['2026-11-25'])
    expect(expectedPaymentDates({ ...payment, payment_method: 'manual' }, '2026-11-28')).toEqual([])
    expect(expectedPaymentDates({ ...payment, recurrence_end_date: '2026-11-01' }, '2026-11-28')).toEqual([])
    expect(expectedPaymentDates({ ...payment, due_date: '2026-01-31', recurrence_day: 31 }, '2026-03-02')).toEqual(['2026-02-28'])
    expect(expectedPaymentDates(payment, '2026-11-26')).toEqual([])
    expect(buildActivityReviewItems(snapshot({ payments: [payment], transactionHistory: [history] }), context(), [], '2026-11-28').some(row => row.key.startsWith('missing:'))).toBe(false)
    expect(buildActivityReviewItems(snapshot({ payments: [payment] }), context(), [], '2026-11-28').some(row => row.key.startsWith('missing:'))).toBe(true)
  })
  it('aynı ödeme planının sonraki dönem geri alması önceki eşleşmeyi silmez', () => {
    expect(paymentOccurrenceRecorded([history, { ...history, id: 'next', payment_due_date: '2026-12-25', occurred_at: '2026-12-25T10:00:00Z' }, { ...history, id: 'undo', title: 'Ödeme geri alındı', occurred_at: '2026-12-25T11:00:00Z' }], 'p', '2026-11-25')).toBe(true)
    expect(dueReminderStage('2026-12-01', '2026-11-28')).toBe('three-days')
    expect(dueReminderStage('2026-11-28', '2026-11-28')).toBe('today')
    expect(dueReminderStage('2026-11-27', '2026-11-28')).toBe('overdue')
    expect(dueReminderStage(null, '2026-11-28')).toBeNull()
  })
})

it('aynı kart ve gün için kaynaklar arası kopyayı işaretler', () => {
  const check = (card_id: string) => buildActivityReviewItems(snapshot({cardExpenses:[expense,
    {...expense,id:'other',card_id,source:'movement_import',description:'IYZICO/Test'}]}),context(),[],'2026-11-28')
    .some(row=>row.key.startsWith('reconciliation:copies:'))
  expect(check('cc')).toBe(true)
  expect(check('other')).toBe(false)
})

it('fark için yalnız karşılaştırmadan önceki aynı yön ve hesaptaki hareketi önerir', () => {
  const ctx = context({ account_events: [account, {...account, amount_kurus:-10000},
    {...account, card_id:'other'}, {...account, created_at:'2026-11-29T00:00:00Z'},
    {...account, occurred_at:'2026-11-10T10:00:00Z'}] })
  expect(driftCandidates(ctx, 'bank', 100, stamp)).toEqual([account])
})

it('kart ödemesi ve transferleri iade onayında ayırır, belirsiz çifti etiketlemez', () => {
  const out = {...account, id:'out', card_id:'second', kind:'withdrawal' as const, amount_kurus:-10000}
  const check = (events: AccountLedger[], credits: CardLedger[]) =>
    refundCandidates(refund, expense, context({account_events:[out,...events],card_credits:credits}))[0].warning
  expect(check([account],[])).toContain('aktarım')
  expect(check([],[credit])).toContain('kart ödemesi')
  expect(check([account],[credit])).toBeUndefined()
})

it('yıl geçişinde kapanışı işlem ayına göre hesaplar ve yeni kanıtla açar', () => {
  const last = {...expense, spent_at:'2026-12-01', installment_count:3}
  const pending = {...last, id:'p', status:'provision' as const}
  const today = '2027-01-03'
  const result = monthlyReview([expense,last,pending,{...last,status:'cancelled'}], today)
  expect(result).toMatchObject({month:'2026-12',count:1, total:100, installments:1, pending:1})
  expect(monthlyReview([pending,last],today)).toEqual(result)
  expect(monthlyReview([pending,{...last,amount:100.01}],today).fingerprint).not.toBe(result.fingerprint)
})

describe('Güvenilirlik', () => {
  const prior = ['08','09','10'].map(month => ({...expense, id:month, spent_at:'2026-'+month+'-10'}))
  it('sabit geçmişte gecikme ve zam sınırı, çoklu alışverişte sessiz', () => {
    expect(recurringReviews(prior,'2026-11-13')).toHaveLength(0)
    expect(recurringReviews(prior,'2026-11-14')).toHaveLength(1)
    expect(recurringReviews([...prior,expense],'2026-11-28')).toHaveLength(0)
    expect(recurringReviews([...prior,{...expense,amount:125}],'2026-11-28')).toHaveLength(1)
    expect(recurringReviews([...prior,prior[0]],'2026-11-28')).toHaveLength(0)
  })
  it('ana alışverişi taksit ile çift saymaz, iptalde bekleyen taksiti işaretler', () => {
    const part = {...base,card_id:'cc',card_expense_id:'e',statement_archive_id:'s',amount:50.01,
      installment_no:1, installment_count:2, status:'paid',due_month:'2026-10-01'} as CardInstallment
    const data = snapshot({cardStatements:[{...base,id:'s',card_id:'cc',statement_date:'2026-10-12',
      statement_debt_amount:50.01,reconciled_bank_amount:50.02} as CardStatementArchive],
      cardExpenses:[{...expense,installment_count:2,statement_archive_id:'s'}], cardInstallments:[part]})
    expect(statementBreakdowns(data)[0]).toMatchObject({total:50.01,gap:0.01,bankGap:0.01})
    expect(planReviews(data,'2026-11-28')).toEqual([])
    data.cardExpenses[0].status='cancelled'
    data.cardInstallments[0].status='scheduled'
    expect(planReviews(data,'2026-11-28')[0].reason).toContain('İptal')
    data.cardExpenses[0].status='posted'
    expect(planReviews(data,'2026-11-28',[{...refund,status:'matched'}])[0].reason).toContain('İade')
    data.cardInstallments[0].current_settlement_id = 'settled'
    expect(planReviews(data,'2026-11-28')[0].reason).toContain('Ödeme')
  })
})
