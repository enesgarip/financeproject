import { supabase } from '../../lib/supabase'
import type { ActivityReview, ActivityTrackingContext } from '../../types/activityTracking'
import { resultFromSupabase, voidResultFromSupabase } from '../result'

export async function fetchActivityTracking() {
  const { data, error } = await supabase.rpc('fetch_activity_tracking')
  return resultFromSupabase(data, error, 'İşlem takibi yüklenemedi.')
}
export async function acknowledgeActivity(context: ActivityTrackingContext) {
  const { error } = await supabase.rpc('acknowledge_activity', { p_read_at: context.read_at, p_balances: context.balances })
  return voidResultFromSupabase(error, 'Görülen işlemler kaydedilemedi.')
}
export async function setActivityReview(key: string, fingerprint: string, status: ActivityReview['status'], until: string | null = null) {
  const { error } = await supabase.rpc('set_activity_review', { p_key: key, p_fingerprint: fingerprint, p_status: status, p_snoozed_until: until })
  return voidResultFromSupabase(error, 'İnceleme durumu kaydedilemedi.')
}
export async function trackExpenseRefund(expenseId: string, amount: number, expectedBy: string) {
  const { error } = await supabase.rpc('track_expense_refund', { p_expense_id: expenseId, p_amount: amount, p_expected_by: expectedBy })
  return voidResultFromSupabase(error, 'İade takibi kaydedilemedi.')
}
export async function matchTrackedRefund(refundId: string, kind: 'account' | 'card', eventId: string) {
  const { error } = await supabase.rpc('match_tracked_refund', { p_refund_id: refundId, p_kind: kind, p_event_id: eventId })
  return voidResultFromSupabase(error, 'İade hareketi bağlanamadı.')
}
export async function cancelRefundTracking(refundId: string) {
  const { error } = await supabase.rpc('cancel_refund_tracking', { p_refund_id: refundId })
  return voidResultFromSupabase(error, 'İade takibi kapatılamadı.')
}
