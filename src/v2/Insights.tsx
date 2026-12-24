import { ChevronRight, CreditCard } from 'lucide-react'
import { Link } from 'react-router'
import { useState } from 'react'
import type { Card } from '../types/database'
import { useBalancePrivacy } from '../hooks/useBalancePrivacy'
import { bankHueStyle, limitGroupStats } from '../pages/CardsPage.helpers'
import { cardProvisionAmount } from '../utils/financeSummary'
import { addDays, dateInputValue, formatDate } from '../utils/date'
import { sumTL } from '../utils/money'
import type { DashboardUpcomingItem } from '../utils/dashboardUpcoming'

export function WalletCard({ card, cards }: { card: Card; cards: Card[] }) {
  const { formatAmount, hidden, maskText } = useBalancePrivacy()
  const stats = limitGroupStats(card, cards)
  const path = '/kartlar?section=kartlar&card=' + card.id
  return <details className="v-plastic" style={bankHueStyle(card.bank_name,cards)}>
    <summary>
      <span><CreditCard size={18}/>{maskText(card.bank_name)}<ChevronRight size={18}/></span>
      <span className="v-card-debt">
        <span>{maskText(card.card_name)}</span>
        <strong><small>Borç</small> <span>{formatAmount(card.debt_amount)}</span></strong>
      </span>
      {stats.sharedLimit > 0 && <>
        {!hidden && <span className="v-track"><i style={{width: stats.usageRate+'%'}}/></span>}
        <span className="v-card-limit">{stats.isShared ? 'Ortak limitten kalan' : 'Kalan limit'}<b>{formatAmount(stats.availableLimit)}</b></span>
      </>}
    </summary>
    <nav aria-label={maskText(card.card_name)+' ayrıntıları'}>
      <Link to={path}>Kart ayrıntıları<ChevronRight size={16}/></Link>
      <Link to={path+'&panel=ekstreler'}>Ekstre borcu <b>{formatAmount(card.statement_debt_amount)}</b></Link>
      <Link to={path+'&panel=donem'}>Dönem içi <b>{formatAmount(card.current_period_spending)}</b></Link>
      <Link to={path+'&panel=provizyon'}>Provizyon <b>{formatAmount(cardProvisionAmount(card))}</b></Link>
      <Link to={path+'&panel=taksitler'}>Taksitler<ChevronRight size={16}/></Link>
    </nav>
  </details>
}

type AgendaProps = {
  items: DashboardUpcomingItem[]
  today: string
  date: string
  select: (date: string) => void
  cash: number | null
}

export function Agenda({ items, today, date, select, cash }: AgendaProps) {
  const { formatAmount, hidden } = useBalancePrivacy()
  const first = new Date(today+'T12:00:00')
  const days = Array.from({length:31}, (_,i) => addDays(first,i))
  const last = days[days.length-1]
  const month = (d: Date) => d.toLocaleDateString('tr-TR',{month:'long'})
  const change = (item: DashboardUpcomingItem) => item.direction === 'inflow' ? item.cashImpactAmount : -item.cashImpactAmount
  const balance = (end: string) => sumTL([cash,...items.filter(i=>i.obligation.date<=end).map(change)])
  const shortfall = cash === null || hidden ? null : days.map(dateInputValue).find(day=>balance(day)<0)
  return <div className="v-agenda">
    <div className="v-range"><strong>{month(first)}{month(first)!==month(last) && ' – '+month(last)}</strong>
      <button aria-pressed={!date} onClick={()=>select('')}>Tümü</button>
    </div>
    <div className="v-days" role="group" aria-label="Vade günü">
      {['Pt','Sa','Ça','Pe','Cu','Ct','Pz'].map(label=><small key={label}>{label}</small>)}
      {days.map((day,index)=>{
        const key = dateInputValue(day)
        const rows = items.filter(i=>i.obligation.date===key)
        const income = rows.some(i=>i.direction==='inflow')
        const cost = rows.some(i=>i.direction==='outflow' && i.settlement !== 'credit_card')
        const card = rows.some(i=>i.settlement==='credit_card')
        return <button key={key} style={index ? undefined : {gridColumn: (first.getDay()+6)%7+1}}
          aria-label={formatDate(key)+', '+rows.length+' hareket'+(income?', giriş':'')+(cost?', çıkış':'')+(card?', karta yansır':'')}
          aria-current={index===0?'date':undefined} aria-pressed={key===date}
          onClick={()=>select(key===date?'':key)}>
          {day.getDate()===1 ? <small className="v-first">{day.toLocaleDateString("tr-TR",{day:"numeric",month:"short"})}</small> : day.getDate()}<span aria-hidden="true">
            {income && <b className="v-inflow">+</b>}{cost && <b className="v-outflow">−</b>}{card && <b className="v-card">K</b>}
          </span>
        </button>
      })}
    </div>
    <div className="v-key"><b className="v-inflow">+ Giriş</b><b className="v-outflow">− Çıkış</b>
      {items.some(i=>i.settlement==='credit_card') && <b className="v-card">K · Karta yansır</b>}</div>
    {date && <div role="status" className="v-day-total">
      <b>{formatDate(date)}</b>
      {cash!==null && <span>Tahmini gün sonu nakdi <strong>{formatAmount(balance(date))}</strong></span>}
      {!items.some(i=>i.obligation.date===date) && <span>Kayıtlı hareket yok.</span>}
    </div>}
    {!date && shortfall && <button className="v-risk" onClick={()=>select(shortfall)}>{formatDate(shortfall)} · Nakit eksiye düşebilir →</button>}
    {cash!==null && <small>Bugünkü nakit ve takvimdeki nakit hareketleriyle hesaplanır. Plansız harcamalar hariç.</small>}
  </div>
}

const palette = ['#168472','#6193d4','#db9041','#9e78ce','#c96280','#7d969c']
export function Allocation({ groups }: {groups:{name:string;value:number}[]}) {
  const { hidden, maskText, formatAmount } = useBalancePrivacy()
  const [focus, setFocus] = useState('')
  const parts = groups.filter(g=>g.value>0).sort((a,b)=>b.value-a.value)
  const total = sumTL(parts.map(g=>g.value))
  if(hidden || !total || groups.some(g=>g.value<0)) return null
  const slices = parts.length>6 ? [...parts.slice(0,5),{name:'Diğer kayıtlar',value:sumTL(parts.slice(5).map(g=>g.value))}] : parts
  const selected = slices.find(g=>g.name===focus) ?? slices[0]
  const pct = (n:number)=> (100*n/total).toLocaleString('tr-TR',{maximumFractionDigits:1})+'%'
  const stops = slices.map((g,i)=>{
    const start = sumTL(slices.slice(0,i).map(x=>x.value))
    return palette[i]+' '+100*start/total+'% '+100*sumTL([start,g.value])/total+'%'
  })
  return <section className="v-tile">
    <div className="v-heading"><h2>Varlık dağılımı</h2></div>
    <div className="v-mix">
      <div className="v-ring" style={{background:'conic-gradient('+stops.join(',')+')'}} aria-hidden><b>{pct(selected.value)}</b></div>
      <div>{slices.map((g,i)=><button key={i} aria-pressed={g===selected} onClick={()=>setFocus(g.name)}>
        <i style={{background:palette[i]}}/>{maskText(g.name)}<b>{pct(g.value)}</b>
      </button>)}</div>
    </div>
    <div className="v-day-total" role="status"><span>{maskText(selected.name)}<strong>{formatAmount(selected.value)}</strong></span></div>
  </section>
}
