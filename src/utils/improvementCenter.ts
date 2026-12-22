import { topics, type Topic } from './agentTopics'
export type { Topic } from './agentTopics'
import type { ReviewItem } from '../types/activityTracking'
import { usageActions, type UsageInsights } from './usageStatistics'

import type { ClientError, ClientErrorSource } from '../types/database'

const errorTopics = {
  error:'client', boundary:'boundary', network:'network', security:'security',
  resource:'resource', unhandledrejection:'rejection',
} as const satisfies Record<ClientErrorSource,Topic>

export function recurringErrors(rows: Pick<ClientError,'source'|'fingerprint'>[]) {
  const groups = new Map<string,number>()
  const totals = new Map<Topic,{count:number; groups:number}>()
  for (const {source,fingerprint} of rows) {
    if (!fingerprint || !Object.hasOwn(errorTopics,source)) continue
    const key = source + ':' + fingerprint
    const count = (groups.get(key) ?? 0) + 1
    groups.set(key,count)
    if (count < 2) continue
    const topic = errorTopics[source]
    const total = totals.get(topic) ?? {count:0,groups:0}
    total.count += count === 2 ? 2 : 1
    if (count === 2) total.groups++
    totals.set(topic,total)
  }
  return Array.from(totals, ([topic,total])=>({topic,...total}))
}

export type Proposal = { topic: Topic; count: number; label: string; evidence: string }
export function suggestions(items: ReviewItem[], usage?: UsageInsights | null, errors: ReturnType<typeof recurringErrors> = []) {
  const result: Proposal[] = []
  const push = (topic: Topic, count: number, evidence: string, prefix = '') => {
    if (count >= 2) result.push({topic,count,evidence,label:prefix + topics[topic][0]})
  }
  for (const topic of ['copies','category','plan'] as const) {
    const key = topic === 'category' ? 'category:' : 'reconciliation:' + topic + ':'
    push(topic,items.filter(row => row.key.startsWith(key)).length,'açık inceleme')
  }
  for (const error of errors) push(error.topic,error.count, 'kayıt · ' + error.groups + ' tekrarlayan hata grubu')
  push('sms',usage?.automation?.sms_errors ?? 0,'son 7 günde SMS hatası')
  for (const flow of usage?.flows ?? []) {
    if (!Object.hasOwn(usageActions,flow.subject)) continue
    const prefix = usageActions[flow.subject].label + ' · '
    push('failure',flow.failed,'son 7 günde başarısız deneme',prefix)
    if (flow.closed_before_submit >= 3 && flow.closed_before_submit * 2 >= flow.opened)
      push('flow',flow.closed_before_submit,'son 7 günde gönderilmeden kapatılan form',prefix)
  }
  return result.sort((a,b) => b.count-a.count)
}

// Public template is reconstructed from an allowlist, never from the editable brief.
export function publicTemplate(topic: Topic) {
  const [title,body] = topics[topic]
  return { title, body, url:'https://github.com/enesgarip/financeproject/issues/new?' + new URLSearchParams({title,body}) }
}
export type Draft = { id:string; topic:Topic; title:string; text:string; done:boolean }
export function readDrafts(owner:string): Draft[] {
  const value: unknown = JSON.parse(localStorage.getItem('denge.ideas.v1.'+owner) ?? '[]')
  if (!Array.isArray(value) || !value.every(d => d && typeof d.id === 'string' && typeof d.title === 'string'
    && typeof d.text === 'string' && typeof d.done === 'boolean' && typeof d.topic === 'string' && Object.hasOwn(topics,d.topic))) throw new Error()
  return value
}
export function saveDrafts(owner:string, previous:Draft[], next:Draft[]) {
  if (JSON.stringify(readDrafts(owner)) !== JSON.stringify(previous)) throw new Error()
  localStorage.setItem('denge.ideas.v1.'+owner,JSON.stringify(next))
}
export function taskBrief(draft:Draft) {
  return [draft.title,draft.text,'Önce mevcut akışı incele. Örnek verilerle mobil ve masaüstü testleri ekle. Gerçek finans verilerini kullanma. Değişikliği inceleme için hazırla, canlıya alma.'].join('\n\n')
}

/** Compare recorded events, not unique transactions or causal impact. */
export function weeklyTrend(usage?: UsageInsights | null) {
  const current = usage?.comparison
  const previous = usage?.previous
  if (!current || !previous) return null
  const before = previous.failed + previous.completed
  const after = current.failed + current.completed
  if (Math.min(before, after) < 10) return null
  const ratio = (failed: number, total: number) =>
    (failed * 100 / total).toLocaleString('tr-TR', { maximumFractionDigits: 1 })
  return 'Başarısız denemelerin payı önceki 7 günde %' + ratio(previous.failed, before)
    + ', son 7 günde %' + ratio(current.failed, after) + '.'
}
