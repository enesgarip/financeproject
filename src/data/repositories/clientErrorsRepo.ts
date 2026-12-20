// İstemci hata kayıtları (client_errors — Sentry'siz izleme). Yazan taraf
// lib/errorReport (lib katmanı, doğrudan supabase); burası yalnız DataHealth
// yüzeyinin OKUMA + temizleme yolu.
import { supabase } from '../../lib/supabase'
import type { ClientError } from '../../types/database'
import { resultFromSupabase, type Result } from '../result'

export async function fetchRecentClientErrors(days = 7, limit = 50): Promise<Result<ClientError[]>> {
  const since = new Date(Date.now() - days * 86_400_000).toISOString()
  const { data, error } = await supabase
    .from('client_errors')
    .select('*')
    .gte('created_at', since)
    .order('created_at', { ascending: false })
    .limit(limit)

  return resultFromSupabase((data ?? []) as ClientError[], error, 'İstemci hata kayıtları yüklenemedi.')
}

export async function clearClientErrors(): Promise<Result<null>> {
  // RLS zaten kendi satırlarına daraltır; tarih filtresi "tümü" için alt sınır.
  const { error } = await supabase.from('client_errors').delete().gte('created_at', '1970-01-01')
  return resultFromSupabase(null, error, 'İstemci hata kayıtları temizlenemedi.')
}

/** Only aggregate recurrence is used by the development center. */
export async function repeatedErrorCount() {
  const { data, error } = await supabase.from('client_errors')
    .select('fingerprint')
    .gte('created_at', new Date(Date.now() - 7 * 86400000).toISOString())
    .order('created_at', { ascending: false }).limit(100)
  if (error) throw new Error('Hata özeti alınamadı.')
  const counts = new Map<string, number>()
  for (const { fingerprint } of data ?? []) {
    if (fingerprint) counts.set(fingerprint, (counts.get(fingerprint) ?? 0) + 1)
  }
  return Math.max(0, ...counts.values())
}
