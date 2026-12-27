import { ArrowRightLeft, ChartPie, ListChecks, ReceiptText, Target, TrendingUp, Wallet } from 'lucide-react'
import { useState } from 'react'
export const shortcuts = {
  transfer: ['Aktar', '/kartlar?section=hesaplar&task=transfer', ArrowRightLeft],
  monthly: ['Aylık özet', '/?overview=1#aylik-harcamalar', ChartPie],
  bills: ['Faturalar', '/?overview=1#aylik-faturalar', ReceiptText],
  pay: ['Öde', '/odemeler', ReceiptText],
  spend: ['Harcama', '/kartlar?section=kartlar&panel=manuel', Wallet],
  compare: ['Karşılaştır', '/analiz#karsilastirma', TrendingUp],
  budget: ['Bütçe', '/odemeler/hedefler#ay-butcesi', Target],
  shopping: ['Liste', '/odemeler/liste', ListChecks],
  assets: ['Varlıklar', '/varliklar', ChartPie],
} as const
type Shortcut = keyof typeof shortcuts
type Preferences = { first: Shortcut; second: Shortcut; recent: boolean; summary: boolean }
export const defaults: Preferences = {first:'transfer',second:'pay',recent:true,summary:true}

export function useTodayPreferences(userId?: string) {
  const key = 'denge.today.shortcuts.' + userId
  const [saved,setSaved] = useState(() => {
    try {
      const value = JSON.parse(localStorage.getItem(key) ?? 'null')
      if (value && Object.hasOwn(shortcuts,value.first) && Object.hasOwn(shortcuts,value.second)
        && value.first !== value.second && typeof value.recent==='boolean' && typeof value.summary==='boolean')
        return {key, value:value as Preferences}
    } catch { /* Storage may be blocked. */ }
    return {key,value:defaults}
  })
  const [status,setStatus] = useState('')
  function update(value: Preferences) {
    setSaved({key,value})
    try {
      if (!userId) throw new Error()
      localStorage.setItem(key,JSON.stringify(value))
      setStatus('Bu cihazda kaydedildi.')
    } catch { setStatus('Yalnızca bu görünümde geçerli.') }
  }
  return {value:saved.key===key ? saved.value : defaults, update, status}
}
