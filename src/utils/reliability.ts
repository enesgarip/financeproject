import type { FinanceSnapshot } from '../data/repositories/financeSnapshotRepo'
import type { ReviewItem, RefundTracking } from '../types/activityTracking'
import type { CardExpense } from '../types/database'
import { diffTL, sumTL, toKurus } from './money'
import { purchaseMerchant } from './transactionFingerprint'

type Line = { id: string; description: string; amount: number; part?: string }
const href = (card: string, panel: string) => '/kartlar?section=kartlar&card=' + encodeURIComponent(card) + '&panel=' + panel

export function statementBreakdowns(data: FinanceSnapshot) {
  const lines = new Map<string, Line[]>()
  function append(key: string, row: Line) {
    const group = lines.get(key) ?? []
    group.push(row)
    lines.set(key, group)
  }
  for (const row of data.cardExpenses) {
    if (row.statement_archive_id && row.status === 'posted' && row.installment_count <= 1)
      append(row.card_id + ':' + row.statement_archive_id, { id: row.id, description: row.description, amount: row.amount })
  }
  for (const row of data.cardInstallments) {
    if (row.statement_archive_id && row.status !== 'scheduled')
      append(row.card_id + ':' + row.statement_archive_id, { id: row.id, description: row.description, amount: row.amount,
        part: row.installment_no + '/' + row.installment_count })
  }
  return data.cardStatements.map(statement => {
    const rows = lines.get(statement.card_id + ':' + statement.id) ?? []
    const total = sumTL(rows.map(row => row.amount))
    const bank = statement.reconciled_bank_amount
    return { statement, rows, total, gap: diffTL(bank ?? statement.statement_debt_amount, total),
      bankGap: bank == null ? null : diffTL(bank, statement.statement_debt_amount) }
  }).sort((a,b) => b.statement.statement_date.localeCompare(a.statement.statement_date))
}

export function planReviews(data: FinanceSnapshot, today: string, refunds: RefundTracking[] = []) {
  const items: ReviewItem[] = []
  const expenses = new Map(data.cardExpenses.map(row => [row.id, row]))
  const matched = new Map(refunds.filter(row => row.status === 'matched').map(row => [row.expense_id,row]))
  const flagged = new Set<string>()
  const seen = new Set<string>()
  for (const row of data.cardInstallments) {
    const id = row.card_expense_id
    if (!id) continue
    const key = id + ':' + row.installment_no
    const duplicate = seen.has(key)
    seen.add(key)
    const parent = expenses.get(id)
    const refund = matched.get(id)
    const reason = duplicate ? 'Aynı taksit numarası tekrarlanıyor.'
      : row.installment_no < 1 || row.installment_no > row.installment_count ? 'Taksit numarası plan dışında.'
      : row.status !== 'scheduled' ? null
      : row.current_settlement_id || row.paid_at ? 'Ödeme kaydına rağmen taksit bekliyor.'
      : parent && parent.installment_count !== row.installment_count ? 'Taksit sayısı alışveriş kaydıyla uyuşmuyor.'
      : parent?.status === 'cancelled' ? 'İptal edilen alışverişte gelecek taksit var.'
      : refund ? 'İade eşleşti ama gelecek taksit var. Bankanın planı değiştirip değiştirmediğini kontrol et.'
      : row.due_month.slice(0,7) < today.slice(0,7) ? 'Geçmiş ayın taksiti hâlâ bekliyor.'
      : null
    if (!reason || flagged.has(id)) continue
    flagged.add(id)
    items.push({ key:'reconciliation:plan:' + id, fingerprint:[row.id,row.updated_at,parent?.updated_at,refund?.updated_at].join(':'),
      title:row.description, reason: reason + ' ' + row.installment_no + '/' + row.installment_count,
      amount:row.amount, priority:1, group:'movements', href:href(row.card_id,'taksitler') })
  }
  return items
}

// Require exactly one purchase in each prior month and a stable billing day.
export function recurringReviews(expenses: CardExpense[], today: string) {
  const items: ReviewItem[] = []
  const [year, month, day] = today.split('-').map(Number)
  const months = Array.from({length:4}, (_,i) => new Date(Date.UTC(year,month-1-i,1)).toISOString().slice(0,7))
  const groups = new Map<string, CardExpense[][]>()
  for (const row of expenses) {
    const index = months.indexOf(row.spent_at.slice(0,7))
    if (index < 0 || row.status === 'cancelled' || row.installment_count > 1 || row.amount <= 0 || row.source === 'carryover') continue
    const merchant = purchaseMerchant(row.description)
    if (merchant.length < 4) continue
    const key = row.card_id + ':' + merchant
    const group = groups.get(key) ?? months.map((): CardExpense[] => [])
    group[index].push(row)
    groups.set(key,group)
  }
  for (const group of groups.values()) {
    if (group[0].length > 1 || group.slice(1).some(rows => rows.length !== 1 || rows[0].status !== 'posted')) continue
    const prior = group.slice(1).map(rows => rows[0])
    const days = prior.map(row => Number(row.spent_at.slice(8,10)))
    const amounts = prior.map(row => toKurus(row.amount))
    if (Math.max(...days) - Math.min(...days) > 3 || Math.max(...amounts) * 100 > Math.min(...amounts) * 110) continue
    const current = group[0][0]
    if (current ? toKurus(current.amount) * 100 < Math.max(...amounts) * 125 : day <= Math.max(...days) + 3) continue
    const row = current ?? prior[0]
    items.push({ key:'subscription:pattern:' + row.id, fingerprint:[months[0],...amounts,toKurus(current?.amount)].join(':'),
      title:row.description, amount:row.amount, priority:2, group:'movements', href:href(row.card_id,row.status === 'provision' ? 'provizyon' : 'donem'),
      reason:current ? 'Bu ayki tutar önceki üç ayın en yüksek tutarından en az %25 fazla.'
        : 'Üç ay düzenli görülen alışveriş bu ay görünmüyor. Gösterilen tutar geçen aya ait.' })
  }
  return items
}
