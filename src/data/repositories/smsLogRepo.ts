import { supabase } from '../../lib/supabase'
import type { SmsLog } from '../../types/database'
import { resultFromSupabase, type Result } from '../result'

export async function fetchSmsLog(limit = 20, selected?: string | null): Promise<Result<SmsLog[]>> {
  const query = supabase
    .from('sms_log')
    .select('*')
    .order('created_at', { ascending: false }).order('id', { ascending: false })
    .limit(limit)
  const {data,error} = await (selected ? query.eq('id', selected) : query)

  return resultFromSupabase((data ?? []) as SmsLog[], error, 'SMS geçmişi yüklenemedi.')
}

/** Tanınamayan SMS'ler: hangi formatların kaçtığını çıkarmak için ham metinler. */
export async function fetchUnrecognizedSmsLog(limit = 50): Promise<Result<SmsLog[]>> {
  const { data, error } = await supabase
    .from('sms_log')
    .select('*')
    .eq('sms_type', 'unrecognized')
    .order('created_at', { ascending: false })
    .limit(limit)

  return resultFromSupabase((data ?? []) as SmsLog[], error, 'Tanınamayan SMS listesi yüklenemedi.')
}

// The control list needs no message text, amounts or merchant information.
export async function fetchSmsOutcomes(limit: number) {
  const {data,error} = await supabase.from('sms_log')
    .select('created_at,status,sms_type')
    .order('created_at',{ascending:false}).order('id',{ascending:false}).limit(limit)
  if (error) throw error
  return data ?? []
}
