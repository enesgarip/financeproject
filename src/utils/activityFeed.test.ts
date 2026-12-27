import { describe, expect, it } from 'vitest'
import type { CardLedger, TransactionHistory, TransactionHistoryType } from '../types/database'
import { activityDay, buildActivityFeed, groupByDate } from './activityFeed'

function tx(type: TransactionHistoryType, title: string, note: string | null = null, source_table: string | null = null): TransactionHistory {
  return {
    id: `${type}-${title}`,
    user_id: 'user-1',
    created_at: '2026-07-01T12:00:00Z',
    updated_at: '2026-07-01T12:00:00Z',
    occurred_at: '2026-07-01T12:00:00Z',
    type,
    title,
    amount: 500,
    source_table,
    source_id: 'source-1',
    source_event_id: null,
    note,
  }
}

function direction(row: TransactionHistory) {
  return buildActivityFeed([], [], [row], [])[0]?.direction
}

it('shows linking an existing expense as neutral', () => {
  expect(direction({ ...tx('payment', 'Su banka kaydıyla eşlendi'), matched_card_expense_id: 'e' })).toBe('neutral')
})

describe('transaction history activity directions', () => {
  it('treats positive payment and loan magnitudes as outflows', () => {
    expect(direction(tx('payment', 'Kira ödendi'))).toBe('outflow')
    expect(direction(tx('loan', 'Kredi taksiti ödendi'))).toBe('outflow')
  })

  it('shows undo history as neutral because no automatic cash refund occurs', () => {
    expect(direction(tx('loan', 'Kredi taksiti ödemesi geri alındı'))).toBe('neutral')
  })

  it('derives account movement and transfer direction from semantics', () => {
    expect(direction(tx('transfer', 'Maaş hesabı para girişi'))).toBe('inflow')
    expect(direction(tx('transfer', 'Nakit hesabı para çıkışı'))).toBe('outflow')
    expect(direction(tx('transfer', 'Hesaplar arası transfer'))).toBe('neutral')
  })

  it('derives debt and asset directions without using amount sign', () => {
    expect(direction(tx('debt', 'Alacak kapandı', 'Banka hesabına tahsil edildi.'))).toBe('inflow')
    expect(direction(tx('debt', 'Borç kapandı', 'Banka hesabından ödendi.'))).toBe('outflow')
    expect(direction(tx('asset', 'Altın alındı'))).toBe('outflow')
    expect(direction(tx('asset', 'Altın satıldı'))).toBe('inflow')
  })

  it('shows statement cutting as neutral and expense cancellation as inflow', () => {
    expect(direction(tx('card', 'Kart ekstresi kesildi', null, 'card_statement_archives'))).toBe('neutral')
    expect(direction(tx('card', 'Market harcaması iptal edildi', null, 'card_expenses'))).toBe('inflow')
  })

  it('sıfır tutarlı ledger olayı (reclass) yönsüzdür — UI "−₺0,00" basmasın', () => {
    const ledgerBase = { user_id: 'u', created_at: '2026-07-01T12:00:00Z', updated_at: '2026-07-01T12:00:00Z', card_id: 'c1', occurred_at: '2026-07-01T12:00:00Z', note: null, source_table: null, source_id: null }
    const [reclass] = buildActivityFeed(
      [{ ...ledgerBase, id: 'e1', kind: 'reclass', amount_kurus: 0, statement_delta_kurus: -23000, current_delta_kurus: 0, provision_delta_kurus: 23000 }],
      [],
      [],
      [{ id: 'c1', card_name: 'Black' }],
    )
    expect(reclass!.direction).toBe('neutral')
    expect(reclass!.title).toBe('Borç kırılımı kayması')
  })
})

describe('buildActivityFeed — otomatik ledger yankısı (UX turu B16)', () => {
  const ledgerBase = { id: 'cl1', user_id: 'u', card_id: 'c1', kind: 'debit', amount_kurus: 85000, statement_delta_kurus: 0, current_delta_kurus: 85000, provision_delta_kurus: 0, note: 'Borç değişimi (otomatik kayıt)', occurred_at: '2026-09-08T13:00:30.000Z', created_at: '2026-09-08T13:00:30.000Z' } as unknown as CardLedger
  const cards = [{ id: 'c1', card_name: 'Bonus Gold' }]

  it('"Tümü" görünümünde aynı tutarlı geçmiş kaydı varsa otomatik satır gizlenir', () => {
    const history = { ...tx('card', 'Migros', 'Pesin kart harcamasi.'), amount: 850, occurred_at: '2026-09-08T13:00:31.000Z' }
    const all = buildActivityFeed([ledgerBase], [], [history], cards, 'all')
    expect(all.map((item) => item.source)).toEqual(['transaction_history'])
    expect(all[0].detail).toBe('Peşin kart harcaması.')
  })

  it('geçmiş kaydı yoksa ya da filtre ledger ise otomatik satır kalır', () => {
    expect(buildActivityFeed([ledgerBase], [], [], cards, 'all')).toHaveLength(1)
    const history = { ...tx('card', 'Migros', null), amount: 850, occurred_at: '2026-09-08T13:00:31.000Z' }
    expect(buildActivityFeed([ledgerBase], [], [history], cards, 'card_ledger')).toHaveLength(1)
  })
})

describe('R05 · hareket günü İstanbul takviminde', () => {
  it.each([
    ['2024-02-28T20:59:59Z', '2024-02-28'],
    ['2024-02-28T21:00:00Z', '2024-02-29'],
    ['2024-02-29T21:00:00Z', '2024-03-01'],
    ['2026-12-31T20:59:59Z', '2026-12-31'],
    ['2026-12-31T21:00:00Z', '2027-01-01'],
    ['2026-09-30', '2026-09-30'],
  ])('%s → %s', (timestamp, expected) => expect(activityDay(timestamp)).toBe(expected))

  it('UTC ve +03:00 ile gelen aynı an aynı gün altında listelenir', () => {
    const rows = ['2026-09-30T21:30:00Z', '2026-10-01T00:30:00+03:00']
      .map((occurred_at, index) => ({ ...tx('payment', String(index)), occurred_at }))
    const days = groupByDate(buildActivityFeed([], [], rows, []))
    expect([...days.keys()]).toEqual(['2026-10-01'])
    expect(days.get('2026-10-01')).toHaveLength(2)
  })
})
