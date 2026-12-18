import type { SmsLog } from '../types/database'
import { normalizeSmsWhitespace } from './smsParser'

// Input is newest first. A delivery count is not proof of a duplicate charge.
export function groupSmsLogs(logs: SmsLog[]) {
  const groups = new Map<string, { log: SmsLog; count: number }>()
  for (const log of logs) {
    const text = normalizeSmsWhitespace(log.raw_sms)
    const key = text ? JSON.stringify([log.user_id, log.sms_type, log.status, log.amount,
      log.summary, log.error_message, text]) : log.id
    const previous = groups.get(key)
    if (previous) previous.count++
    else groups.set(key, { log, count: 1 })
  }
  return [...groups.values()]
}
