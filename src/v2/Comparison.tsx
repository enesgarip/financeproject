import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { useCategorySpendingHistory } from '../app/useCategorySpendingHistory'
import { useBalancePrivacy } from '../hooks/useBalancePrivacy'
import type { Card, NetWorthSnapshot } from '../types/database'
import { formatDate, startOfToday } from '../utils/date'
import { diffTL } from '../utils/money'
import { compareSpending, comparisonPeriods, wealthPoints } from './comparisonModel'

function Wealth({points}:{points:NetWorthSnapshot[]}) {
  const {formatAmount} = useBalancePrivacy()
  if (points.length<2) return <p>Değişimi göstermek için bu aralıkta en az iki günlük kayıt gerekiyor.</p>
  const first = points[0]
  const last = points[points.length-1]
  const values = points.map(row=>row.net_worth)
  const low = Math.min(...values)
  const span = Math.max(...values)-low
  const start = Date.parse(first.snapshot_date)
  const duration = Date.parse(last.snapshot_date)-start
  const coordinates = points.map(row=>{
    const x = (Date.parse(row.snapshot_date)-start)/duration*300
    const y = span ? 85-(row.net_worth-low)/span*75 : 47
    return x+','+y
  })
  const change = diffTL(last.net_worth,first.net_worth)
  return <>
    <strong className="v-change">{change>0?'+':''}{formatAmount(change)}</strong>
    <svg viewBox="-3 0 306 96" role="img" aria-label={'Net değer değişimi, '+points.length+' günlük kayıt'}>
      <path d="M0 10H300 M0 47H300 M0 85H300" stroke="var(--line)" strokeDasharray="4 4"/>
      <polyline points={coordinates.join(' ')} fill="none" stroke="var(--primary)" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round"/>
    </svg>
    {[first,last].map(row=><div className="v-pair" key={row.id}><span>{formatDate(row.snapshot_date)}</span><b>{formatAmount(row.net_worth)}</b></div>)}
    <p>İki dönemin ilk ve son kaydı arasındaki fark. Ara günler kayıtlara göre çizilir.</p>
  </>
}

export function Comparison({cards,snapshots}:{cards:Card[];snapshots?:NetWorthSnapshot[] | null}) {
  const [completed,setCompleted] = useState(false)
  const {formatAmount,hidden} = useBalancePrivacy()
  const history = useCategorySpendingHistory()
  const [now] = useState(startOfToday)
  const model = useMemo(()=>history.data ? compareSpending(cards,history.data,now,completed) : null,[cards,history.data,now,completed])
  const [first,last] = comparisonPeriods(now,completed)
  const max = Math.max(1,...(model?.periods.map(row=>Math.abs(row.total??0))??[]))
  return <section className="v-compare v-column">
    <div className="v-mode" role="group" aria-label="Karşılaştırma dönemi">
      <button aria-pressed={!completed} onClick={()=>setCompleted(false)}>Aynı günler</button>
      <button aria-pressed={completed} onClick={()=>setCompleted(true)}>Son iki tam ay</button>
    </div>
    {hidden ? <p>Tutarlar gizliyken grafikler ve öneriler kapalı.</p> :
    <div className="v-grid" key={first.start}>
      <section className="v-tile">
        <div className="v-heading"><h2>Harcama değişimi</h2></div>
        {history.isError ? <div role="alert" className="v-retry">Harcamalar alınamadı.<button onClick={()=>void history.refetch()}>Tekrar dene</button></div>
          : !model ? <p role="status">Harcamalar yükleniyor…</p> : <>
          <strong className="v-change">{model.change===null ? 'Karşılaştırma için kayıt eksik' : (model.change>0?'+':'')+formatAmount(model.change)}</strong>
          <p>{completed ? 'Son iki tamamlanmış takvim ayı' : 'Her iki ayın ilk '+Number(last.end.slice(-2))+' günü'} · Kesinleşmiş hesap ve kart harcamaları</p>
          {model.periods.map(row=><div key={row.start}>
            <div className="v-pair"><span>1–{formatDate(row.end)}</span><b>{row.total===null?'Kayıt yok':formatAmount(row.total)}</b></div>
            {row.total!==null && row.total>=0 && <div className="v-meter"><i style={{width:row.total/max*100+'%'}}/></div>}
          </div>)}
          {model.increase && <Link className="v-advice" to="/analiz#kategori-analizi">
            <b>{model.increase.name} · {formatAmount(model.increase.amount)} artış</b>
            İki dönemde de görülen kategorilerde en büyük artış burada. Tek seferlik giderleri incele →
          </Link>}
          {model.change!==null && model.change<0 && <Link className="v-advice" to="/odemeler/hedefler#birikim-hedefleri">
            <b>Harcaman {formatAmount(Math.abs(model.change))} azaldı.</b>
            Yaklaşan ödemeleri karşıladıysan kalan tutarı birikim hedefin için değerlendir →
          </Link>}
          {!model.increase && <Link to="/analiz#kategori-analizi">Harcama dağılımı →</Link>}
        </>}
      </section>
      <section className="v-tile">
        <div className="v-heading"><h2>Net değer değişimi</h2></div>
        {snapshots===null ? <p>Geçmişe erişilemiyor.</p> : snapshots ? <Wealth points={wealthPoints(snapshots,first.start,last.end)}/> : <p role="status">Geçmiş yükleniyor…</p>}
        <Link to="/analiz">Tüm analizler →</Link>
      </section>
    </div>}
  </section>
}
