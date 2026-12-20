import { afterEach, expect, it, vi } from 'vitest'
import { discardPending, drainExpenses, enqueueExpense, readOutbox, type PendingExpense } from './expenseOutbox'

afterEach(() => { vi.unstubAllGlobals() })
it('kullanıcıları ayırır, aynı olayı tekilleştirir ve başarısız gönderimi aynı kimlikle tekrarlar', async () => {
  const store = new Map<string,string>()
  vi.stubGlobal('sessionStorage', { getItem:store.get.bind(store), setItem:store.set.bind(store), removeItem:store.delete.bind(store) })
  vi.stubGlobal('window', new EventTarget())
  const row: PendingExpense = { source:'manual', sourceEventId:'id', cardId:'c', amount:1.05, description:'Test',
    category:'Diğer', spentAt:'2026-10-26', installmentCount:1, status:'posted' }
  enqueueExpense('a',row)
  enqueueExpense('a',row)
  expect(readOutbox('b')).toEqual([])
  expect(await drainExpenses('a',async () => false)).toBe(0)
  expect(readOutbox('a')).toEqual([row])
  const send = vi.fn(async () => true)
  await Promise.all([drainExpenses('a',send),drainExpenses('a',send)])
  expect(send).toHaveBeenCalledExactlyOnceWith(row)
  expect(readOutbox('a')).toEqual([])
  enqueueExpense('a',row)
  expect(discardPending('a','other')).toBe(false)
  expect(discardPending('a','id')).toBe(true)
  expect(readOutbox('a')).toEqual([])
})
