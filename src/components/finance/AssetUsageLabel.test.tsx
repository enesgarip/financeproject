// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type { Asset } from '../../types/database'
import { AssetUsageLabel } from './AssetUsageLabel'
const mocks = vi.hoisted(() => ({ save: vi.fn(), invalidate: vi.fn() }))
vi.mock('../../app/useCrudRows', () => ({ useInvalidateCrudRows: () => mocks.invalidate }))
vi.mock('../../data/repositories/crudRepo', () => ({ saveCrudRow: mocks.save }))
afterEach(() => { cleanup(); vi.resetAllMocks() })
const asset = { id: 'gold', name: 'Altınım', source: 'gold_ledger', category: 'Altın', amount: 12, estimated_value_try: 60000 } as Asset
it('eski kayıt belirtilmedi açılır; altın defterinde yalnız etiket yazılır ve kaldırılabilir', async () => {
  mocks.save.mockResolvedValue({ ok: true, data: asset })
  const { rerender } = render(<AssetUsageLabel asset={asset} />)
  const select = screen.getByRole('combobox') as HTMLSelectElement
  expect(select.value).toBe('')
  fireEvent.change(select, { target: { value: 'emergency' } })
  await waitFor(() => expect(mocks.invalidate).toHaveBeenCalledTimes(1))
  expect(mocks.save).toHaveBeenCalledWith('assets', { usage_label: 'emergency' }, 'gold')
  rerender(<AssetUsageLabel asset={{ ...asset, usage_label: 'emergency' }} />)
  expect(select.value).toBe('emergency')
  await waitFor(() => expect(select.disabled).toBe(false))
  fireEvent.change(select, { target: { value: '' } })
  await waitFor(() => expect(mocks.save).toHaveBeenLastCalledWith('assets', { usage_label: null }, 'gold'))
})
it('kayıt hatasında eski etiketi korur ve yeniden denenebilir', async () => {
  mocks.save.mockResolvedValue({ ok: false, error: { message: 'Bağlantı yok' } })
  render(<AssetUsageLabel asset={{ ...asset, usage_label: 'long_term' }} />)
  fireEvent.change(screen.getByRole('combobox'), { target: { value: 'spendable' } })
  expect((await screen.findByRole('alert')).textContent).toBe('Bağlantı yok')
  expect((screen.getByRole('combobox') as HTMLSelectElement).value).toBe('long_term')
  expect(mocks.invalidate).not.toHaveBeenCalled()
})

it('formdan değişen veya kaldırılan etiket güncel kayıttan okunur', () => {
  const { rerender } = render(<AssetUsageLabel asset={{ ...asset, usage_label: 'emergency' }} />)
  rerender(<AssetUsageLabel asset={{ ...asset, usage_label: 'long_term' }} />)
  expect((screen.getByRole('combobox') as HTMLSelectElement).value).toBe('long_term')
  rerender(<AssetUsageLabel asset={{ ...asset, usage_label: null }} />)
  expect((screen.getByRole('combobox') as HTMLSelectElement).value).toBe('')
})
