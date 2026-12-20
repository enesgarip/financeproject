import { expect, it } from 'vitest'
import { smsGuidance, smsHealth } from './automationHealth'

const now = Date.parse('2026-12-20T12:00:00Z')
const row = (days:number, status: 'success'|'error'='success') => ({
  created_at:new Date(now - days * 86400000).toISOString(), status, sms_type:'card_expense' as const,
})

it('ayrı günlerde düzenli kayıt varsa sessizliği gösterir', () => {
  expect(smsHealth([],now).quiet).toBe(false)
  expect(smsHealth([row(8),row(8),row(8),row(9)],now).quiet).toBe(false)
  expect(smsHealth([row(7),row(8),row(9),row(10)],now).quiet).toBe(true)
  expect(smsHealth([row(6),row(8),row(9),row(10)],now).quiet).toBe(false)
})

it('hata serisini ilk başarıda keser ve gelecekteki kaydı saymaz', () => {
  const status = smsHealth([row(4,'error'),row(3),row(2,'error'),row(-1),row(1,'error'),row(0,'error')],now)
  expect(status).toMatchObject({streak:3,errors:4,lastSuccess:row(3),title:'Son 3 SMS işlenemedi'})
})

it('tanınmayan mesaj ve kart hatası için farklı yönlendirme verir', () => {
  expect(smsGuidance({sms_type:'unrecognized',error_message:null})).toContain('tanınmadı')
  expect(smsGuidance({sms_type:'card_expense',error_message:'Kart takma adı bulunamadı.'})).toContain('son dört')
})
