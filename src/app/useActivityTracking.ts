import { useQuery } from '@tanstack/react-query'
import { useAuth } from '../auth/useAuth'
import { fetchActivityTracking } from '../data/repositories/activityTrackingRepo'

export function useActivityTracking() {
  const { user } = useAuth()
  return useQuery({
    queryKey: ['activity-tracking', user?.id], enabled: Boolean(user), staleTime: 30_000,
    refetchInterval: 60_000,
    queryFn: async () => {
      const result = await fetchActivityTracking()
      if (!result.ok) throw new Error(result.error.message)
      if (!result.data || typeof result.data.read_at !== 'string' || !Array.isArray(result.data.reviews) || !Array.isArray(result.data.recent_expenses) || !Array.isArray(result.data.refunds)) throw new Error('İşlem takibi için oturumu yenile.')
      return result.data
    },
  })
}
