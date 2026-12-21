import type { Card, CardExpense } from '../types/database'
import { addDays, dateInputValue } from './date'

export function frequentCards(cards: Card[], expenses: CardExpense[], today: string) {
  const start = dateInputValue(addDays(new Date(today + 'T00:00:00'), -89))
  const counts = new Map<string, number>()
  for (const expense of expenses) {
    if (expense.status !== 'posted' || expense.amount <= 0) continue
    const day = expense.spent_at.slice(0, 10)
    if (day < start || day > today) continue
    counts.set(expense.card_id, (counts.get(expense.card_id) ?? 0) + 1)
  }
  return cards.filter(card => card.card_type === 'kredi_karti')
    .sort((a, b) => (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0))
}
