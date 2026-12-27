// @vitest-environment happy-dom
import { cleanup, renderHook } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { useUsageView } from '../app/usageStatistics'
import { recordUsage } from '../lib/usageTelemetry'
import { workspaceUsage } from './navigation'

vi.mock('../auth/useAuth', () => ({ useAuth: () => ({ user: { id: 'owner' } }) }))
vi.mock('../lib/usageTelemetry', () => ({ recordUsage: vi.fn() }))
afterEach(cleanup)

it('yalnız izinli bölüm geçişlerini kaydeder, aynı bölümdeki filtreleri saymaz', () => {
  const { rerender } = renderHook(({ page }) => useUsageView(workspaceUsage(page)), {
    initialProps: { page: 'bugun', filter: '' },
  })
  for (const page of ['hesaplar', 'plan', 'plan', 'portfoy', 'bugun', 'bildirim', 'kart=123', 'constructor']) {
    rerender({ page, filter: 'gizli içerik' })
  }
  expect(vi.mocked(recordUsage).mock.calls).toEqual(
    ['v2-today', 'v2-accounts', 'v2-plan', 'v2-portfolio', 'v2-today']
      .map(subject => ['owner', { kind: 'tab', subject }]),
  )
})
