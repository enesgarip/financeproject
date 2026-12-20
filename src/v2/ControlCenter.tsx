import { lazy, Suspense, useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useActivityTracking } from '../app/useActivityTracking'
import { useFinanceSnapshot } from '../app/useFinanceSnapshot'
import { useForeignCardSms } from '../app/useForeignCardSms'
import { buildActivityReviewItems, reviewIsHidden, trackingToday } from '../utils/activityTracking'
import { setActivityReview } from '../data/repositories/activityTrackingRepo'
import { useBalancePrivacy } from '../hooks/useBalancePrivacy'
import { Button } from '../components/ui/button'
import type { ReviewItem } from '../types/activityTracking'

const Development = lazy(()=>import('./Development'))
const groups = { movements:'Hareketler', dues:'Vadeler', accounts:'Hesaplar' }

export default function ControlCenter({owner,children}:{owner:string;children:ReactNode}) {
  const tracking = useActivityTracking()
  const snapshot = useFinanceSnapshot()
  const foreign = useForeignCardSms()
  const { formatAmount, maskText } = useBalancePrivacy()
  const [visited,setVisited] = useState(false)
  const [develop,setDevelop] = useState(false)
  const [group,setGroup] = useState<ReviewItem['group'] | 'all'>('all')
  const [limit,setLimit] = useState(4)
  const [busy,setBusy] = useState(false)
  const [message,setMessage] = useState('')
  const ctx = tracking.data
  const data = snapshot.data
  const rows = useMemo(()=>{
    if (!ctx || !data) return []
    const time = new Date(ctx.read_at)
    return buildActivityReviewItems(data,ctx,foreign.data?.rows ?? [],trackingToday(time))
      .filter(item=>!reviewIsHidden(item,ctx.reviews,time))
  },[ctx,data,foreign.data])
  const incomplete = tracking.isError || snapshot.isError || foreign.isError || foreign.isPending || foreign.data?.recoveryWarning || data?.missingTables.length
  const filtered = rows.filter(item=>group==='all' || item.group===group)
  async function mark(item:ReviewItem, later:boolean) {
    if (busy || !ctx) return
    setBusy(true)
    setMessage('')
    try {
      const result = await setActivityReview(item.key,item.fingerprint,later?'snoozed':'reviewed',
        later ? new Date(Date.parse(ctx.read_at)+86400000).toISOString() : null)
      if (!result.ok) throw new Error()
      await tracking.refetch({throwOnError:true})
      setMessage(later?'Bir gün ertelendi.':'İncelendi olarak kaydedildi.')
    } catch { setMessage('İşlem doğrulanamadı. Listeyi yenile.') }
    finally { setBusy(false) }
  }
  return <div className="v-column">
    <section className="v-tile">
      <nav aria-label="Merkez seçimi" className="my-3 grid grid-cols-2 gap-1 rounded-xl bg-page p-1 text-sm font-semibold">
        {['Finansal kontrol','Geliştirme'].map((label,i)=><button key={label} aria-pressed={develop===Boolean(i)}
          className="min-h-11 rounded-lg px-1 aria-pressed:bg-raised aria-pressed:text-primary aria-pressed:shadow-sm"
          onClick={()=>{ if (i) setVisited(true); setDevelop(Boolean(i)) }}>{label}</button>)}
      </nav>
      {Boolean(incomplete) && <p role="alert">Bazı kaynaklar eksik. İnceleme sayısı değişebilir. <button className="underline" onClick={()=>void Promise.all([tracking.refetch(),snapshot.refetch(),foreign.refetch()])}>Kaynakları yenile</button></p>}
      {visited && <div hidden={!develop}><Suspense fallback={<p>Öneriler hazırlanıyor…</p>}><Development owner={owner} items={rows}/></Suspense></div>}
      {!develop && <>
        <div className="v-heading"><h2>Finansal kontrol merkezi</h2></div>
        {!ctx || !data ? <p>{incomplete ? 'Liste doğrulanamadı.' : 'İşlemler kontrol ediliyor…'}</p> : <>
          <p>{rows.length} açık inceleme · {rows.filter(r=>r.priority<=1).length} öncelikli</p>
          <div className="flex flex-wrap gap-2">
            {(['all','movements','dues','accounts'] as const).map(key=><button key={key} aria-pressed={group===key}
              className="min-h-11 rounded-xl border border-line px-3 text-sm font-medium aria-pressed:bg-primary aria-pressed:text-primary-foreground"
              onClick={()=>{setGroup(key); setLimit(4)}}>{key==='all'?'Tümü':groups[key]}</button>)}
          </div>
          {filtered.slice(0,limit).map(item=><article key={item.key} className="mt-3 min-w-0 border-t border-line pt-3">
            <span className="text-xs text-ink-muted">{item.priority<=1 ? 'Öncelikli · ':''}{groups[item.group]}</span>
            <Link className="mt-1 flex flex-wrap justify-between gap-2 font-semibold text-primary" to={item.href}>
              <span className="min-w-0 break-words">{maskText(item.title)} →</span>
              {item.amount!=null && <span>{formatAmount(item.amount)}</span>}
            </Link>
            <p className="break-words">{maskText(item.reason)}</p>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" disabled={busy} onClick={()=>void mark(item,false)}>İnceledim</Button>
              <Button size="sm" variant="ghost" disabled={busy} onClick={()=>void mark(item,true)}>1 gün ertele</Button>
            </div>
          </article>)}
          {!filtered.length && !incomplete && <p>Bu listede bekleyen inceleme yok.</p>}
          {filtered.length>limit && <button className="min-h-11 font-semibold text-primary" onClick={()=>setLimit(n=>n+6)}>Daha fazla göster ({filtered.length-limit})</button>}
          {message && <p role="status">{message}</p>}
          <p>İnceleme durumu bakiyeni değiştirmez. <Link className="underline" to="/kartlar?tracking=1#islem-takibi">İncelenenleri yönet</Link></p>
        </>}
      </>}
    </section>
    {!develop && children}
  </div>
}
