import { expect, it } from 'vitest'
import type { SmsLog } from '../types/database'
import { groupSmsLogs } from './smsLogGroups'

it('aynı bildirimi son kaydıyla gösterir, farklı saatleri ve hataları ayırır', () => {
  const log: SmsLog = { id: '1', user_id: 'u', created_at: '2026-07-31T09:13:42Z',
    sms_type: 'card_expense', status: 'success', amount: 20, summary: 'Market',
    error_message: null, raw_sms: '09:13:42 Market' }
  const groups = groupSmsLogs([log, { ...log, id: '2', raw_sms: '09:13:42\n Market' },
    { ...log, id: '3', raw_sms: '09:13:43 Market' }, { ...log, id: '4', status: 'error' }])
  expect(groups.map(({ log, count }) => [log.id, count])).toEqual([['1', 2], ['3', 1], ['4', 1]])
})
