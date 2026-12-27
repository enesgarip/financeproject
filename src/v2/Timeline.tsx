import { useUsageView } from '../app/usageStatistics'
import { FlowAmount } from './FlowAmount'
import { Skeleton } from '../components/ui/skeleton'
import { EmptyState } from '../components/EmptyState'
import { ArrowDownLeft, ArrowUpRight, ChevronDown, ReceiptText, RefreshCw, Search, X } from 'lucide-react'
import { useContext, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { TimelineMemory } from './timelineMemory'
import { Link, useLocation } from 'react-router'
import { activityDay, groupByDate, type ActivityItem } from '../utils/activityFeed'
import { formatDate } from '../utils/date'
import { foldSearchText } from '../utils/searchText'
import type { AnalysisData } from '../utils/analysisView'
import { useBalancePrivacy } from '../hooks/useBalancePrivacy'
import { CategorySpendingChart } from '../pages/AnalysisPage.categories'

const sources = { card_ledger: 'Kart', account_ledger: 'Hesap', transaction_history: 'İşlem' }
const cashDirections: Record<string, string> = { inflow: 'Giriş', outflow: 'Çıkış' }
const debtDirections: Record<string, string> = { debtIncrease: 'Borç artışı', debtDecrease: 'Borç azalışı' }
const allDirections = { ...cashDirections, ...debtDirections }

function directionsFor(scope: string) {
  if (scope === 'card_ledger') return debtDirections
  if (scope === 'account_ledger' || scope === 'transaction_history') return cashDirections
  return allDirections
}

function matchesDirection(item: ActivityItem, direction: string) {
  if (!direction) return true
  if (item.source !== 'card_ledger') return item.direction === direction
  return (direction === 'debtIncrease' && item.direction === 'outflow')
    || (direction === 'debtDecrease' && item.direction === 'inflow')
}

type Props = { data: AnalysisData; items: ActivityItem[]; ledgerItems: ActivityItem[]; loading: boolean; refreshing: boolean; unavailable: string[]; refresh: () => void }

export function Timeline(props: Props) {
  useUsageView({ kind: 'tab', subject: 'v2-activity' })
  const { key } = useLocation()
  return <TimelineList key={key} {...props}/>
}

function TimelineList({ data, items: combined, ledgerItems, loading, refreshing, unavailable, refresh }: Props) {
  const { maskText } = useBalancePrivacy()
  const { key, state } = useLocation()
  const memory = useContext(TimelineMemory)
  const [saved] = useState(() => memory?.read(key))
  const [search, setSearch] = useState(saved?.search ?? '')
  const [account, setAccount] = useState(saved?.account ?? '')
  const [month, setMonth] = useState(saved?.month ?? '')
  const [scope, setScope] = useState(saved?.scope ?? (state?.recentId ? 'transaction_history' : ''))
  const [direction,setDirection] = useState(saved?.direction ?? '')
  const [limit, setLimit] = useState(saved?.limit ?? 25)
  const [expanded,setExpanded] = useState<string>(saved?.expanded ?? state?.recentId ?? '')
  const [filtersOpen,setFiltersOpen] = useState(saved?.filtersOpen ?? false)
  const restored = useRef(false)
  const list = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    if (loading || restored.current) return
    restored.current = true
    if (saved) {
      window.scrollTo(0, saved.scroll)
      const row = list.current?.querySelector<HTMLElement>('details[open] summary.v-row')
      if (row && row.getBoundingClientRect().bottom>0 && row.getBoundingClientRect().top<window.innerHeight) row.focus({preventScroll:true})
    }
    else if (state?.recentId) list.current?.querySelector('details[open] summary.v-row')?.scrollIntoView({block:'center'})
  }, [loading, saved, state])
  useLayoutEffect(() => {
    if (loading) return
    function remember() {
      memory?.save(key, {search, account, month, scope, direction, limit, expanded, filtersOpen, scroll:window.scrollY})
    }
    remember()
    window.addEventListener('scroll', remember, {passive:true})
    return () => window.removeEventListener('scroll', remember)
  }, [memory,key,loading,search,account,month,scope,direction,limit,expanded,filtersOpen])

  const failed = unavailable.length > 0
  const cards = useMemo(() => new Map(data.cards.map(card => [card.id, card])), [data.cards])
  const index = useMemo(() => {
    const months = new Set<string>()
    function prepare(item: ActivityItem) {
      const month = activityDay(item.timestamp).slice(0, 7)
      months.add(month)
      const text = foldSearchText([item.title, item.detail, cards.get(item.cardId ?? '')?.card_name].join(' '))
      return { item, month, text }
    }
    return {
      combined: combined.map(prepare),
      ledger: ledgerItems.map(prepare),
      months: [...months].sort().reverse(),
    }
  }, [combined, ledgerItems, cards])
  // Borç filtresinde geçmişle tekilleştirilen kart olayları da kendi yönleriyle aranır.
  const useLedger = account || scope === 'card_ledger' || scope === 'account_ledger' || debtDirections[direction]
  const items = useLedger ? index.ledger : index.combined
  const monthName = (value: string) => new Date(value+'-01T12:00:00').toLocaleDateString('tr-TR',{month:'long',year:'numeric'})
  const chips = [
    { id:'direction', text:allDirections[direction], clear:setDirection },
    { id:'account', text:account && maskText(cards.get(account)?.card_name ?? 'Hesap'), clear:setAccount },
    { id:'month', text:month && monthName(month), clear:setMonth },
  ].filter(chip=>chip.text)
  const query = foldSearchText(search)
  const filtered = items.filter(({ item, month: itemMonth, text }) =>
    matchesDirection(item, direction) && (!account || item.cardId === account) && (!month || month === itemMonth)
    && (!scope || item.source === scope)
    && (!query || text.includes(query)))
  const [undo, setUndo] = useState<(() => void) | null>(null)
  function reset() {
    setUndo(() => () => {
      setSearch(search)
      setDirection(direction)
      setMonth(month)
      setAccount(account)
      setExpanded(expanded)
      setFiltersOpen(filtersOpen)
      setLimit(limit)
      setUndo(null)
    })
    setDirection('')
    setSearch('')
    setMonth('')
    setAccount('')
    setExpanded('')
    setFiltersOpen(false)
    setLimit(25)
  }
  return <section ref={list} className="v-tile v-time">
    <div className="v-heading"><h2>Son hareketler</h2><button aria-label="Listeyi yenile" className="shell-tool" disabled={loading || refreshing} onClick={refresh}><RefreshCw size={18}/></button></div>
    <div className="v-options" role="group" aria-label="Hareket görünümü">
      {[['','Tümü'],['account_ledger','Hesap'],['card_ledger','Kart'],['transaction_history','İşlemler'],['categories','Kategori']].map(([id,label]) =>
        <button key={id} aria-pressed={scope === id} onClick={() => { if (scope===id) return
          setUndo(null)
          setScope(id)
          if (direction && !directionsFor(id)[direction]) setDirection('')
          if (id==='transaction_history' || (id && !ledgerItems.some(item=>item.cardId===account && item.source===id))) setAccount('')
          setExpanded('')
          setLimit(25) }}>{label}</button>)}
    </div>
    {scope === 'categories' ? <CategorySpendingChart data={data}/> : <>
      <label className="v-search"><Search size={17}/><input type="search" aria-label="Hareket ara" placeholder="Açıklama veya işlem ara" value={search} onChange={event => {setUndo(null);setSearch(event.target.value); setLimit(25)}}/></label>
      <details className="v-refine" open={filtersOpen} onToggle={event => setFiltersOpen(event.currentTarget.open)}>
        <summary>Filtreler{chips.length>0 && ' · '+chips.length+' etkin'}</summary>
      <div className="v-filter">
        <select aria-label="Hareket yönü" value={direction} onChange={event=>{setUndo(null);setDirection(event.target.value);setLimit(25)}}>
          <option value="">Tüm yönler</option>
          {Object.entries(directionsFor(scope)).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
        {scope !== 'transaction_history' && <select aria-label="Hesap veya kart" value={account} onChange={event => {setUndo(null);setAccount(event.target.value); setLimit(25)}}>
          <option value="">Tüm hesap ve kartlar</option>
          {data.cards.filter(card => ledgerItems.some(item => item.cardId === card.id && (!scope || item.source === scope))).map(card =>
            <option key={card.id} value={card.id}>{card.bank_name} · {card.card_name}</option>)}
        </select>}
        <select aria-label="Hareket ayı" value={month} onChange={event => {setUndo(null);setMonth(event.target.value); setLimit(25)}}>
          <option value="">Tüm aylar</option>
          {index.months.map(m => <option key={m} value={m}>{monthName(m)}</option>)}
        </select>
      </div>
      </details>
      {!filtersOpen && chips.length>0 && <div className="v-chips" role="group" aria-label="Etkin filtreler">
        {chips.map(chip=><button key={chip.id} aria-label={chip.text+' filtresini kaldır'}
          onClick={()=>{chip.clear(''); setLimit(25)}}>{chip.text}<X size={14} aria-hidden/></button>)}
      </div>}
      {!loading && (search||chips.length>0) && <div className="v-range"><span role="status">{filtered.length} sonuç</span><button onClick={reset}>Temizle</button></div>}
      {undo && <div className="v-range"><span role="status">Filtreler temizlendi.</span><button onClick={undo}>Geri al</button></div>}
      {refreshing && <p role="status">Hareketler yenileniyor…</p>}
      {!refreshing && failed && <div className="v-retry" role="alert">
        <div><strong>{unavailable.length===2 ? 'Kart ve hesap' : unavailable[0]} hareketleri güncellenemedi.</strong>
          <span>Liste eksik veya eski olabilir. Filtrelerin korunur.</span></div>
        <button onClick={refresh}>Tekrar dene</button>
      </div>}
      {loading ? <div role="status" aria-busy="true">
        <p>Hareketler yükleniyor…</p>
        {[1,2,3].map(i=><Skeleton key={i} className="mb-3 h-12"/>)}
      </div> : <>
        {!failed && !refreshing && !filtered.length && (search || chips.length
          ? <EmptyState size="sm" variant="transactions" title="Eşleşen hareket yok" description="Aramayı değiştir veya etkin filtreleri temizle."/>
          : scope ? <EmptyState size="sm" variant="transactions" title="Bu bölümde hareket yok"
              description="Diğer kaynaklardaki kayıtları da inceleyebilirsin."
              action={<button className="min-h-11 font-semibold text-primary" onClick={()=>setScope('')}>Tüm hareketleri göster</button>}/>
          : <EmptyState size="sm" variant="transactions" title="Henüz hareket yok"
              description="Hesap ve kart işlemlerin tarihe göre burada sıralanır."
              action={<Link className="inline-flex min-h-11 items-center font-semibold text-primary" to={data.cards.length ? '/kartlar?section=kartlar&panel=manuel' : '/kartlar?section=hesaplar&new=1'}>
                {data.cards.length ? 'Harcama ekle' : 'İlk hesabını ekle'}
              </Link>}/>)}
        {[...groupByDate(filtered.slice(0,limit).map(row => row.item))].map(([day, rows]) => <div key={day}>
          <h3>{formatDate(day)}</h3>
          {rows.map(item => {
            const Icon = item.direction === 'inflow' ? ArrowDownLeft : item.direction === 'outflow' ? ArrowUpRight : ReceiptText
            const card = cards.get(item.cardId ?? '')
            return <details key={item.id} open={expanded===item.id}>
              <summary className="v-row" onClick={event=>{
                event.preventDefault()
                setExpanded(expanded===item.id ? '' : item.id)
              }}><span className="v-icon"><Icon size={17}/></span>
                <span className="v-label">{maskText(item.title)}<small>{maskText(card?.card_name ?? sources[item.source])}</small></span>
                {item.amountTL != null && <FlowAmount flow={item.direction} value={item.amountTL} ledger={item.source==='card_ledger'}/>}
                <ChevronDown size={16} className="v-chevron"/>
              </summary>
              <p>{maskText(item.detail || sources[item.source])} · {formatDate(day)}</p>
              {card && <Link state={{fromTimeline:key}} className="inline-flex min-h-11 items-center text-sm font-semibold text-primary" to={'/kartlar?section='+(card.card_type === 'banka_karti' ? 'hesaplar' : 'kartlar')+'&card='+card.id}>Kaynağa git →</Link>}
            </details>
          })}
        </div>)}
        {filtered.length > limit && <button className="min-h-11 text-primary" onClick={() => setLimit(limit+25)}>Daha fazla göster ({filtered.length-limit})</button>}
        <p>Hesap ve kart defterlerinin her birinden son 200 kayıt taranır. Daha eski hareketler için <Link className="underline" to="/?bolum=hesaplar">Hesaplarım</Link> bölümünü aç.</p>
      </>}
    </>}
  </section>
}
