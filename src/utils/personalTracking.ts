import type { CardStatementArchive, PersonalTrackingEntry } from '../types/database'
import { sumTL } from './money'

/** Yalnız bilgi amaçlı toplam; finansal pozisyon/nakit akışı girdisi değildir. */
export function summarizePersonalTracking(rows: Pick<PersonalTrackingEntry, 'person_name' | 'amount'>[]) {
  const people = new Map<string, { personName: string; amounts: number[] }>()
  for (const row of rows) {
    const name = row.person_name.trim().replace(/\s+/g, ' ')
    const key = name.toLocaleLowerCase('tr-TR')
    const person = people.get(key) ?? { personName: name, amounts: [] }
    person.amounts.push(row.amount)
    people.set(key, person)
  }
  return [...people.values()]
    .map(({ personName, amounts }) => ({ personName, count: amounts.length, total: sumTL(amounts) }))
    .sort((a, b) => a.personName.localeCompare(b.personName, 'tr'))
}

/** Fully paid archives only; partial payments and other cards never contribute. */
export function paidTrackingAmount(
  row: Pick<PersonalTrackingEntry, 'amount' | 'linked_card_id'>,
  archives: Pick<CardStatementArchive, 'card_id' | 'status' | 'statement_debt_amount'>[],
) {
  if (!row.linked_card_id) return row.amount
  return sumTL(archives.filter((archive) => archive.card_id === row.linked_card_id && archive.status === 'paid')
    .map((archive) => archive.statement_debt_amount))
}
