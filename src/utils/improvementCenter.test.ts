import { afterEach, expect, it, vi } from 'vitest'
import type { ReviewItem } from '../types/activityTracking'
import type { UsageInsights } from './usageStatistics'
import { recurringErrors, weeklyTrend, publicTemplate, readDrafts, saveDrafts, suggestions, taskBrief, type Draft } from './improvementCenter'

afterEach(()=>vi.unstubAllGlobals())
const draft:Draft = {id:'local',title:'Kişisel not',text:'Özel veri',topic:'sms',done:false}

it('haftalık hata ve form terklerini eşiklerle önerir',()=>{
  const usage = {flows:[{subject:'expense',opened:6,closed_before_submit:3,failed:1}],automation:{sms_errors:2}} as UsageInsights
  expect(suggestions([],usage).map(row=>row.topic)).toEqual(['flow','sms'])
  usage.flows[0].opened++
  usage.flows[0].failed++
  expect(suggestions([],usage).map(row=>row.topic)).toEqual(['sms','failure'])
})
it('öneriye ve GitHub bağlantısına özel veri taşınmaz',()=>{
  const rows = ['a','b'].map(id=>({key:'category:'+id,title:draft.title,reason:draft.text,amount:123.45})) as ReviewItem[]
  expect(suggestions(rows.slice(1))).toEqual([])
  const result = suggestions(rows)
  expect(result[0].count).toBe(2)
  expect(JSON.stringify(result)).not.toContain(draft.title)
  expect(new URL(publicTemplate(result[0].topic).url).searchParams.get('body')).not.toContain(draft.text)
  expect(taskBrief(draft)).toContain(draft.text)
})
it('hesaplar ayrı tutulur ve eski sekme yeni taslağı ezemez',()=>{
  const map = new Map()
  vi.stubGlobal('localStorage',{getItem:map.get.bind(map),setItem:map.set.bind(map)})
  saveDrafts('a',[],[draft])
  expect(readDrafts('b')).toEqual([])
  expect(()=>saveDrafts('a',[],[])).toThrow()
  expect(readDrafts('a')).toEqual([draft])
  saveDrafts('a',[draft],[])
  expect(readDrafts('a')).toEqual([])
})

it('iki dönemde de yeterli sonuç olduğunda başarısız denemelerin payını karşılaştırır',()=>{
  const usage = {comparison:{failed:1,completed:9}, previous:{failed:1,completed:19}} as UsageInsights
  expect(weeklyTrend(usage)).toContain('önceki 7 günde %5, son 7 günde %10')
  usage.previous.completed = 8
  expect(weeklyTrend(usage)).toBeNull()
  expect(weeklyTrend()).toBeNull()
})

it('yalnız tekrarlanan izleri tür başına bir öneride toplar ve özel izleri çıkarır',()=>{
  const errors = recurringErrors([
    ...['a','a','a','b','b','unique',''].map(fingerprint=>({source:'network' as const,fingerprint})),
    {source:'boundary',fingerprint:'a'},
    {source:'resource',fingerprint:'private'},{source:'resource',fingerprint:'private'},
  ])
  expect(errors).toEqual([{topic:'network',count:5,groups:2},{topic:'resource',count:2,groups:1}])
  expect(suggestions([],null,errors).map(item=>item.topic)).toEqual(['network','resource'])
  expect(JSON.stringify(errors)).not.toContain('private')
})
