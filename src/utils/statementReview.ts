import type { CardAlias, CardExpense } from '../types/database'
import { checkStatementParseTotals, type ParsedStatement, type ParsedTransaction } from './denizBankStatementParser'
import { expenseCategories } from './categories'
import { diffTL, sumTL, toKurus, toTL } from './money'
import { normalizedTransactionDescription } from './transactionFingerprint'

type Evidence = Pick<CardExpense, 'status' | 'spent_at' | 'description' | 'amount' | 'installment_count' | 'source_event_id' | 'source' | 'category'>
type Input = { transaction: ParsedTransaction, sourceEventId: string }

export function statementCardCheck(cardId: string, pdfDigits: string, aliases: Pick<CardAlias, 'card_id' | 'last_four_digits'>[]) {
  if (!/^\d{4}$/.test(pdfDigits)) return 'unknown'
  const cards = new Set(aliases.filter(a => a.last_four_digits === pdfDigits).map(a => a.card_id))
  if (cards.has(cardId)) return cards.size === 1 ? 'match' : 'unknown'
  return cards.size || aliases.some(a => a.card_id === cardId) ? 'mismatch' : 'unknown'
}

function merchant(value: string) {
  return normalizedTransactionDescription(value)
    .replace(/^(iyzico|iyzi) +/, '')
    .replace(/ (?:peş|pes) taksit \d+ tk(?: anapara)?$/, '')
}

export function statementBalances(parsed: ParsedStatement) {
  const totals = checkStatementParseTotals(parsed)
  const net = diffTL(sumTL(parsed.transactions.map(row => row.amount)), sumTL((parsed.adjustments ?? []).map(row => row.amount)))
  return { net, ...totals }
}

// Both inputs are scoped to one card. Never use a candidate as an instruction to delete a row.
export function reviewStatementRows(rows: Input[], expenses: Evidence[]) {
  const byEvent = new Set<string>()
  const byPurchase = new Map<string, Evidence[]>()
  const key = (date: string, description: string, amount: number) =>
    JSON.stringify([date, merchant(description), amount])
  for (const expense of expenses) {
    if (expense.status === 'cancelled') continue
    if (expense.source_event_id) byEvent.add(expense.source_event_id)
    if (!merchant(expense.description)) continue
    const id = key(expense.spent_at, expense.description, toKurus(expense.amount))
    const group = byPurchase.get(id) ?? []
    group.push(expense)
    byPurchase.set(id, group)
  }
  const frequency = new Map<string, number>()
  const ids = rows.map(({ transaction: tx }) => {
    const id = key(tx.date, tx.description, toKurus(tx.amount) * (tx.isInstallment ? tx.installmentCount : 1))
    frequency.set(id, (frequency.get(id) ?? 0) + 1)
    return id
  })
  return rows.map(({transaction: tx, sourceEventId}, i) => {
    const id = ids[i]!
    const candidates = byPurchase.get(id) ?? []
    const count = tx.isInstallment ? tx.installmentCount : 1
    const future = toTL(toKurus(tx.amount) * (count - tx.installmentNo))
    const candidate = candidates[0]
    const repeated = byEvent.has(sourceEventId)
    const ambiguous = frequency.get(id)! > 1 || candidates.length > 1
    const conflict = !!candidate && candidate.installment_count !== count
    const reason = ambiguous ? 'Aynı tarih, iş yeri ve tutar birden fazla kayda uyuyor'
      : repeated ? 'Bu belgenin satırı daha önce kaydedilmiş'
      : !candidate ? null
      : conflict ? candidate.source === 'sms' && candidate.installment_count === 1
        ? 'SMS tek çekim, ekstre taksitli' : 'Kayıttaki taksit sayısı farklı'
      : count > 1 ? 'Mevcut planla tarih, iş yeri, adet ve tutar uyumlu'
      : candidate.source === 'sms' ? 'SMS ile tarih, iş yeri ve tutar uyumlu' : 'Mevcut harcamayla uyumlu'
    const needsCheck = ambiguous || repeated || conflict
    const category = !needsCheck && candidate && tx.category === 'Diğer' && candidate.category !== 'Diğer'
      && expenseCategories.includes(candidate.category) ? candidate.category : null
    return { reason, future, needsCheck, category }
  })
}
