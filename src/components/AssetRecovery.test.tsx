// @vitest-environment happy-dom
import { fireEvent, render, screen, cleanup } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { AssetRecovery } from './AssetRecovery'
import { buildBackupPayload, downloadBackupFile } from '../utils/backup'

vi.mock('../utils/backup', async importOriginal => ({
  ...await importOriginal<typeof import('../utils/backup')>(),
  buildBackupPayload: vi.fn(), downloadBackupFile: vi.fn(),
}))
afterEach(() => { cleanup(); vi.clearAllMocks() })
it.each([true,false])('seçili varlık yedekteyse indirir (%s)', async included => {
  const payload = JSON.stringify({schema:'financeproject-v2',tables:{assets:[{id:'a'}]}})
  vi.mocked(buildBackupPayload).mockResolvedValue({payload,totalRows:1})
  render(<AssetRecovery ids={included ? ['a'] : ['a','b']} busy={false} setBusy={vi.fn()} />)
  fireEvent.click(screen.getByRole('button'))
  await screen.findByText(included ? /dosyanın indiğini/ : /doğrulanamadı/)
  expect(downloadBackupFile).toHaveBeenCalledTimes(included ? 1 : 0)
})
