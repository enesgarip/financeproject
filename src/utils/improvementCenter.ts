import type { ReviewItem } from '../types/activityTracking'
import { usageActions, type UsageInsights } from './usageStatistics'

const topics = {
  client: ['Tekrarlanan uygulama hatasını araştır', 'Aynı hata grubunu örnek verilerle yeniden üret. Hata sonrası güvenli dönüş ve tekrar denemeyi test et.'],
  sms: ['SMS okuma hatalarını azalt', 'Tanınmayan biçimler için sentetik mesajlarla ayrıştırma testi ekle. Tekrar gelen mesaj ikinci bir harcama oluşturmamalı.'],
  copies: ['Olası mükerrer kayıtları karşılaştır', 'İki kaynağı yan yana göster. Ayrı alışverişleri otomatik birleştirme.'],
  category: ['Kategori seçimini hızlandır', 'Benzer işlemler için kategori öner. Kullanıcı onayı olmadan geçmiş kayıtları değiştirme.'],
  plan: ['Taksit planı uyarılarını açıkla', 'Plan ile ekstre satırları arasındaki farkı ve kontrol edilecek adımı göster.'],
  flow: ['Yarım kalan adımları sadeleştir', 'Formdan çıkıldığında taslağı koruma ve kaldığı adıma dönme seçeneklerini incele.'],
  failure: ['Tekrarlanan işlem hatalarını incele', 'Başarısız gönderimi örnek verilerle yeniden üret. Tekrar denemede çift kayıt oluşmadığını doğrula.'],
  idea: ['Yeni özellik önerisi', 'Kullanıcı akışını ve kabul ölçütlerini yalnız sentetik örneklerle açıkla.'],
} as const
export type Topic = keyof typeof topics
export type Proposal = { topic: Topic; count: number; label: string; evidence: string }
export function suggestions(items: ReviewItem[], usage?: UsageInsights | null, recurringErrors = 0) {
  const result: Proposal[] = []
  const push = (topic: Topic, count: number, evidence: string, prefix = '') => {
    if (count >= 2) result.push({topic,count,evidence,label:prefix + topics[topic][0]})
  }
  for (const topic of ['copies','category','plan'] as const) {
    const key = topic === 'category' ? 'category:' : 'reconciliation:' + topic + ':'
    push(topic,items.filter(row => row.key.startsWith(key)).length,'açık inceleme')
  }
  push('client',recurringErrors,'son 7 günde aynı uygulama hatası')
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
