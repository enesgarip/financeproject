import type { SmsLog } from '../types/database'

export const smsWindow = 50
type Outcome = Pick<SmsLog,'created_at'|'status'|'sms_type'>

export function smsHealth(rows: Outcome[], now: number) {
  const day = 86_400_000
  const recent = rows.filter(row => Date.parse(row.created_at) <= now)
    .sort((a,b) => Date.parse(b.created_at) - Date.parse(a.created_at))
  const last = recent[0]
  const lastSuccess = recent.find(row => row.status === 'success')
  const errors = recent.filter(row => row.status === 'error').length
  const firstSuccess = recent.findIndex(row => row.status === 'success')
  const streak = firstSuccess < 0 ? recent.length : firstSuccess
  const age = last ? Math.floor((now - Date.parse(last.created_at)) / day) : 0
  // Only flag silence after activity on several separate days in the preceding fortnight.
  const activeDays = new Set(recent.filter(row => row.status === 'success' &&
    Date.parse(last.created_at) - Date.parse(row.created_at) < 14 * day)
    .map(row => Math.floor((Date.parse(row.created_at) + 3 * 3600000) / day)))
  const quiet = age >= 7 && activeDays.size >= 4
  const title = streak >= 3 ? `Son ${streak} SMS işlenemedi`
    : quiet ? `${age} gündür SMS kaydı yok`
    : errors ? `Son ${recent.length} SMS kaydında ${errors} hata` : 'SMS otomasyonu'
  const note = quiet ? 'Kestirmeler otomasyonunu kontrol et. Bu sürede işlem yapmamış da olabilirsin.'
    : errors ? 'Hata nedenlerini incele' : last ? 'Son kayıtları incele' : 'Henüz SMS kaydı yok'
  return {title, note, errors, streak, quiet, lastSuccess, last}
}

export function smsGuidance(log: Pick<SmsLog,'sms_type'|'error_message'>) {
  if (log.sms_type === 'unrecognized') return 'Mesaj biçimi tanınmadı. Banka hareketiyle karşılaştır.'
  if (log.error_message?.includes('takma adı bulunamadı')) return 'İlgili kartın SMS eşleştirmesine son dört haneyi ekle.'
  if (log.error_message?.includes('eventId')) return 'Kestirmede her işlem için sabit bir olay kimliği gönderildiğini kontrol et.'
  if (log.error_message?.includes('birden çok')) return 'Kart eşleşmesi belirsiz. Aynı son dört haneyi kullanan kartları kontrol et.'
  return 'Tekrar göndermeden önce hareketlerde aynı işlem olup olmadığını kontrol et.'
}
