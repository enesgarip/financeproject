// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type { Asset } from '../types/database'
import { deleteAssetsByCategory } from '../data/repositories/crudRepo'
import { AssetBulkDelete } from './AssetsPage.bulkDelete'

vi.mock('../data/repositories/crudRepo', () => ({ deleteAssetsByCategory: vi.fn() }))
afterEach(() => { cleanup(); vi.clearAllMocks() })

function setup() {
  const stocks = ['AKSA', 'SISE'].map(name => ({ id: name, name, category: 'Hisse' } as Asset))
  const onDeleted = vi.fn()
  render(<AssetBulkDelete assets={[...stocks, { id: 'f', name: 'Fon A', category: 'Fon' } as Asset, { id: 'g', name: 'Altın', category: 'Altın' } as Asset]} onDeleted={onDeleted} setPageError={vi.fn()} />)
  fireEvent.click(screen.getByText('Varlıkları toplu sil'))
  fireEvent.click(screen.getByText('Tümünü seç (2)'))
  return onDeleted
}

it('silmeden önce seçimi gösterir ve vazgeçince sıfırlar', () => {
  setup()
  fireEvent.click(screen.getByText('Devam et (2)'))
  fireEvent.click(screen.getByText('Vazgeç'))
  expect(deleteAssetsByCategory).not.toHaveBeenCalled()
  fireEvent.click(screen.getByText('Varlıkları toplu sil'))
  expect(screen.getByText('Devam et (0)').hasAttribute('disabled')).toBe(true)
})

it('yalnızca onaylanan hisseleri siler, hata sonrası seçimi korur', async () => {
  const reload = setup()
  vi.mocked(deleteAssetsByCategory)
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
  expect(deleteAssetsByCategory).toHaveBeenLastCalledWith('Hisse', ['AKSA'])
})

it('tür değişince seçimi temizler ve altını toplu silmeye açmaz', async () => {
  const reload = setup()
  expect(screen.queryByRole('option', { name: 'Altın' })).toBeNull()
  fireEvent.change(screen.getByLabelText('Varlık türü'), { target: { value: 'Fon' } })
  expect(screen.getByText('Devam et (0)').hasAttribute('disabled')).toBe(true)
  fireEvent.click(screen.getByText('Tümünü seç (1)'))
  fireEvent.click(screen.getByText('Devam et (1)'))
  vi.mocked(deleteAssetsByCategory).mockResolvedValueOnce({ ok: true, data: 1 })
  fireEvent.click(screen.getByText('Kalıcı olarak sil'))
  await waitFor(() => expect(reload).toHaveBeenCalledTimes(1))
  expect(deleteAssetsByCategory).toHaveBeenCalledWith('Fon', ['f'])
})
