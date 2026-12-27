import { beforeEach, expect, it, vi } from 'vitest'
import { syncAutoValuedRows } from './valuationSync'

const reads = vi.hoisted(() => [vi.fn(), vi.fn(), vi.fn()])
vi.mock('../data/repositories/valuationRepo', () => ({
  fetchAutoValuedAssets: reads[0],
  fetchAutoValuedDebts: reads[1],
  fetchAutoValuedGoals: reads[2],
}))
vi.mock('../lib/stockQuotesClient', () => ({ fetchStockPrices: vi.fn() }))

const rates = { asOf: null, fetchedAt: '2026-12-26T09:00:00Z', rates: {} }
const user = { id: 'alice' }
beforeEach(() => reads.forEach(read => read.mockReset().mockResolvedValue({ ok: true, data: [] })))

it('aynı oturum ve kurla açılan iki tüketici tek sonucu paylaşır', async () => {
  const banner = syncAutoValuedRows(rates, user)
  expect(syncAutoValuedRows(rates, user)).toBe(banner)
  await expect(banner).resolves.toMatchObject({ updated: 0 })
  for (const read of reads) expect(read).toHaveBeenCalledTimes(1)
  await syncAutoValuedRows(rates, user)
  for (const read of reads) expect(read).toHaveBeenCalledTimes(2)
})

it('oturum, hesap veya kur yenilenince önceki istek paylaşılmaz', async () => {
  await Promise.all([
    syncAutoValuedRows(rates, user),
    syncAutoValuedRows(rates, { ...user }),
    syncAutoValuedRows(rates, { id: 'bob' }),
    syncAutoValuedRows({ ...rates }, user),
  ])
  for (const read of reads) expect(read).toHaveBeenCalledTimes(4)
})

it('hata sonrası aynı sürümle tekrar denenebilir', async () => {
  reads[0].mockRejectedValueOnce(new Error('offline'))
  await expect(syncAutoValuedRows(rates, user)).rejects.toThrow('offline')
  await expect(syncAutoValuedRows(rates, user)).resolves.toMatchObject({ updated: 0 })
})
