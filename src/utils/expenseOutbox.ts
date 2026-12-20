import type { AddCardExpenseInput } from '../data/repositories/cardsRepo'

export type PendingExpense = AddCardExpenseInput & { source: 'manual'; sourceEventId: string }
const key = (owner: string) => 'finance:outbox:v1:' + owner
export const outboxChange = 'finance:outbox-change'

export function readOutbox(owner: string): PendingExpense[] {
  const rows = JSON.parse(sessionStorage.getItem(key(owner)) ?? '[]')
  if (!Array.isArray(rows) || rows.some(row => !row || row.source !== 'manual' || !row.sourceEventId ||
    !row.cardId || !(row.amount > 0) || !row.description || row.carId || row.contextId ||
    !['posted','provision'].includes(row.status))) throw new Error('Sıra doğrulanamadı.')
  return rows
}

function save(owner: string, rows: PendingExpense[]) {
  if (rows.length) sessionStorage.setItem(key(owner), JSON.stringify(rows))
  else sessionStorage.removeItem(key(owner))
  window.dispatchEvent(new Event(outboxChange))
}

export function enqueueExpense(owner: string, input: PendingExpense) {
  const rows = readOutbox(owner)
  if (!rows.some(row => row.sourceEventId === input.sourceEventId)) save(owner, [...rows, input])
}

const sending = new Set<string>()
export const isSending = (owner: string) => sending.has(owner)
export async function drainExpenses(owner: string, send: (row: PendingExpense) => Promise<boolean>) {
  if (sending.has(owner)) return 0
  sending.add(owner)
  let count = 0
  try {
    for (const row of readOutbox(owner)) {
      if (!await send(row)) break
      save(owner, readOutbox(owner).filter(item => item.sourceEventId !== row.sourceEventId))
      count++
    }
    return count
  } finally {
    sending.delete(owner)
  }
}

// Remove only the confirmed head. An uncertain server response may already have committed.
export function discardPending(owner: string, eventId: string) {
  const rows = readOutbox(owner)
  if (sending.has(owner) || rows[0]?.sourceEventId !== eventId) return false
  save(owner, rows.slice(1))
  return true
}
