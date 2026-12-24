import LayoutScan from './LayoutScan'
import { agentTemplate } from '../utils/agentTopics'
import { Link } from 'react-router'
import { fetchRecurringErrors } from '../data/repositories/clientErrorsRepo'
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { fetchUsageInsights } from '../data/repositories/usageStatisticsRepo'
import type { ReviewItem } from '../types/activityTracking'
import { weeklyTrend, publicTemplate, readDrafts, saveDrafts, suggestions, taskBrief, type Draft, type Topic } from '../utils/improvementCenter'
import { Button } from '../components/ui/button'
import { useBalancePrivacy } from '../hooks/useBalancePrivacy'

function load(owner:string) {
  try { return readDrafts(owner) } catch { return null }
}
export default function Development({owner,items}:{owner:string;items:ReviewItem[]}) {
  const [list,setList] = useState(() => load(owner))
  const [edit,setEdit] = useState<Draft>()
  const [preview,setPreview] = useState(false)
  const [notice,setNotice] = useState('')
  const { hidden } = useBalancePrivacy()
  const usage = useQuery({queryKey:['development-week',owner], staleTime:60000,queryFn:async () => {
    const result = await fetchUsageInsights(7)
    if (!result.ok || !result.data || !Array.isArray(result.data.flows)) throw new Error()
    return result.data
  }})
  const errors = useQuery({queryKey:['development-errors',owner],staleTime:60000,queryFn:fetchRecurringErrors})
  const ideas = suggestions(items,usage.data,errors.data)
  const trend = weeklyTrend(usage.data)
  function open(draft:Draft) {
    setEdit(draft)
    setPreview(false)
    setNotice('')
  }
  function create(topic:Topic,title:string) {
    open({id:crypto.randomUUID(),topic,title,text:topic === 'idea' ? '' : publicTemplate(topic).body,done:false})
  }
  function persist(next:Draft[]) {
    if (!list) return
    try {
      saveDrafts(owner,list,next)
      setList(next)
      setEdit(undefined)
      setNotice('Bu tarayıcıdaki liste güncellendi.')
    } catch { setNotice('Kaydedilemedi. Başka bir sekmedeki değişiklikleri ve tarayıcı depolamasını kontrol et.') }
  }
  if (hidden) return <p>Özel notlarını görmek için tutar gizliliğini kapat.</p>
  if (!list) return <p role="alert">Taslaklar okunamadı. Tarayıcı depolamasını kontrol et.</p>
  const template = edit && publicTemplate(edit.topic)
  const agent = edit && agentTemplate(edit.topic)
  return <div className="space-y-3 pb-3 text-sm">
    <h2 className="text-lg font-bold">Geliştirme merkezi</h2>
    {edit && template ? <>
      <label className="block">Başlık<input className="mt-1 block w-full rounded-xl border border-line bg-page p-3" maxLength={120} value={edit.title} onChange={e=>setEdit({...edit,title:e.target.value})}/></label>
      <label className="block">Neyi değiştirelim?<textarea className="mt-1 block w-full rounded-xl border border-line bg-page p-3" rows={5} maxLength={2000} placeholder="Hangi ekranda ne yapmak istiyorsun?" value={edit.text} onChange={e=>setEdit({...edit,text:e.target.value})}/></label>
      <p>Notlar yalnız bu tarayıcıda saklanır. Kart bilgisi, SMS veya şifre yazma.</p>
      <div className="flex flex-wrap gap-2">
        <Button disabled={!edit.title.trim() || !edit.text.trim()} onClick={()=>persist([edit,...list.filter(d=>d.id!==edit.id)])}>Taslağı kaydet</Button>
        <Button variant="outline" onClick={()=>setEdit(undefined)}>Vazgeç</Button>
      </div>
      <button className="min-h-11 font-semibold text-primary" aria-expanded={preview} onClick={()=>setPreview(!preview)}>Geliştirme görevini önizle</button>
      {preview && <div className="space-y-3 rounded-xl border border-line p-3">
        <h3 className="font-bold">Codex için görev</h3>
        <div className="whitespace-pre-wrap break-words">{taskBrief(edit)}</div>
        <Button variant="outline" onClick={async ()=>{
          try { await navigator.clipboard.writeText(taskBrief(edit)); setNotice('Kopyalandı. Codex’e yapıştırarak görevi başlatabilirsin.') }
          catch { setNotice('Metni seçip elle kopyalayabilirsin.') }
        }}>Görevi kopyala</Button>
        <h3 className="font-bold">Herkese açık GitHub taslağı</h3>
        <p>Yalnız aşağıdaki sabit şablon GitHub’a iletilir. Özel notların eklenmez. Yayın kararını GitHub’da verirsin.</p>
        <strong>{template.title}</strong><p>{template.body}</p>
        <a href={template.url} target="_blank" rel="noreferrer" className="inline-block py-2 font-semibold text-primary">GitHub’da şablonu aç ↗</a>
        {agent ? <details className="border-t border-line">
          <summary>Codex ile değişiklik hazırla</summary>
          <p>Depo sahibi bu görevi GitHub’da yayımladığında, ajan etkinse ücretli API kullanımı başlar. İlk gönderimde metni değiştirme. Sonradan düzenlemek başlamış görevi iptal etmez.</p>
          <strong>{agent.title}</strong><p>{agent.body}</p>
          <p>Görev ve üretilen dosyalar herkese açıktır. Notların eklenmez. Ajan canlıya yayın yapamaz.</p>
          <a className="block py-2 font-semibold text-primary" target="_blank" rel="noreferrer" href={'https://github.com/enesgarip/financeproject/issues/new?' + new URLSearchParams(agent)}>GitHub’da ajan görevini incele ↗</a>
          <a className="block py-2 underline" target="_blank" rel="noreferrer" href="https://github.com/enesgarip/financeproject/actions/workflows/denge-codex.yml">Çalışmaları ve sonuçları gör ↗</a>
        </details> : <p>Özel fikirler otomatik çalıştırılmaz. Görevi kopyalayıp Codex’te açabilirsin.</p>}
      </div>}
    </> : <>
      <Button onClick={()=>create('idea','')}>Yeni fikir yaz</Button>
      <LayoutScan/>
      {usage.data?.comparison && <div className="rounded-xl border border-line p-3">
        <h3 className="font-bold">Son 7 gün</h3>
        <p>{usage.data.comparison.completed} tamamlanan işlem · {usage.data.comparison.failed} başarısız deneme</p>
        <p>{trend ?? "Karşılaştırma için iki 7 günlük dönemin her birinde en az 10 işlem sonucu gerekiyor."}</p>
        <Link className="text-primary underline" to="/veri-sagligi/kullanim">Kullanım ayrıntıları</Link>
      </div>}
      <h3 className="font-bold">İyileştirme fırsatları</h3>
      {!!errors.data?.length && <p>İstemci hataları · Son 7 gün, en fazla 100 kayıt. <Link className="text-primary underline" to="/veri-sagligi/islemler#otomasyon">İstemci hatalarını incele</Link></p>}
      {errors.isError && <p>Hata özeti alınamadı. <button className="underline" onClick={()=>void errors.refetch()}>Hataları yenile</button></p>}
      {usage.isError && <p>Haftalık kullanım özeti alınamadı. <button className="underline" onClick={()=>void usage.refetch()}>Yenile</button></p>}
      {usage.isPending && <p>Son hafta inceleniyor…</p>}
      {!ideas.length && errors.isSuccess && usage.isSuccess && <p>Şu anda tekrarlanan bir bulgu görünmüyor.</p>}
      {ideas.map(idea=><button key={idea.label} className="block w-full rounded-xl bg-page p-3 text-left" onClick={()=>create(idea.topic,idea.label)}>
        <strong>{idea.label}</strong><span className="block text-ink-muted">{idea.count} {idea.evidence} · Taslak hazırla →</span>
      </button>)}
      <h3 className="font-bold">Fikirlerim · {list.length}</h3>
      {list.map(d=><div className="border-t border-line pt-2" key={d.id}>
        <button className="block min-h-11 w-full break-words text-left font-semibold text-primary" onClick={()=>open(d)}>{d.done ? 'Tamamlandı · ' : ''}{d.title} →</button>
        <button className="min-h-11 mr-5" onClick={()=>persist(list.map(row=>row.id===d.id ? {...row,done:!row.done}:row))}>{d.done?'Yeniden aç':'Tamamlandı işaretle'}</button>
        <button className="min-h-11 text-destructive" onClick={()=>{if(window.confirm('Bu yerel taslak silinsin mi?')) persist(list.filter(row=>row.id!==d.id))}}>Sil</button>
      </div>)}
    </>}
    {notice && <p role="status">{notice}</p>}
  </div>
}
