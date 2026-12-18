// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type { Asset } from '../types/database'
import { deleteStockAssets } from '../data/repositories/crudRepo'
import { StockBulkDelete } from './AssetsPage.stockBulkDelete'

vi.mock('../data/repositories/crudRepo', () => ({ deleteStockAssets: vi.fn() }))
afterEach(() => { cleanup(); vi.clearAllMocks() })

function setup() {
  const stocks = ['AKSA', 'SISE'].map(name => ({ id: name, name, category: 'Hisse' } as Asset))
  const onDeleted = vi.fn()
  render(<StockBulkDelete stocks={stocks} onDeleted={onDeleted} setPageError={vi.fn()} />)
  fireEvent.click(screen.getByText('Hisseleri toplu sil'))
  fireEvent.click(screen.getByText('Tümünü seç (2)'))
  return onDeleted
}

it('silmeden önce seçimi gösterir ve vazgeçince sıfırlar', () => {
  setup()
  fireEvent.click(screen.getByText('Devam et (2)'))
  fireEvent.click(screen.getByText('Vazgeç'))
  expect(deleteStockAssets).not.toHaveBeenCalled()
  fireEvent.click(screen.getByText('Hisseleri toplu sil'))
  expect(screen.getByText('Devam et (0)').hasAttribute('disabled')).toBe(true)
})

it('yalnızca onaylanan hisseleri siler, hata sonrası seçimi korur', async () => {
  const reload = setup()
  vi.mocked(deleteStockAssets)
    .mockResolvedValueOnce({ ok: false, error: { type: 'unknown', message: 'Silinemedi' } })
    .mockResolvedValueOnce({ ok: true, data: 1 })
  fireEvent.click(screen.getByLabelText('SISE'))
  fireEvent.click(screen.getByText('Devam et (1)'))
  expect(screen.queryByText('SISE')).toBeNull()
  fireEvent.click(screen.getByText('Kalıcı olarak sil'))
  await screen.findByText('Silinemedi')
  expect(reload).not.toHaveBeenCalled()
  fireEvent.click(screen.getByText('Kalıcı olarak sil'))
  await waitFor(() => expect(reload).toHaveBeenCalledTimes(1))
  expect(deleteStockAssets).toHaveBeenLastCalledWith(['AKSA'])
})
