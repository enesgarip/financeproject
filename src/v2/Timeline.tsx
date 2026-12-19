import { ArrowDownLeft, ArrowUpRight, ChevronDown, ReceiptText, RefreshCw, Search } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { groupByDate, type ActivityItem } from '../utils/activityFeed'
import { formatDate } from '../utils/date'
import { normalizeSearchText } from '../utils/searchText'
import type { AnalysisData } from '../utils/analysisView'
import { useBalancePrivacy } from '../hooks/useBalancePrivacy'
import { CategorySpendingChart } from '../pages/AnalysisPage.categories'

const sources = { card_ledger: 'Kart', account_ledger: 'Hesap', transaction_history: 'İşlem' }
type Props = { data: AnalysisData; items: ActivityItem[]; loading: boolean; failed: boolean; refresh: () => void }

export function Timeline({ data, items, loading, failed, refresh }: Props) {
  const { formatAmount, maskText } = useBalancePrivacy()
  const [search, setSearch] = useState('')
  const [account, setAccount] = useState('')
  const [month, setMonth] = useState('')
  const [scope, setScope] = useState('')
  const [direction,setDirection] = useState('')
  const [limit, setLimit] = useState(25)
  const months = [...new Set(items.map(item => item.timestamp.slice(0,7)))].sort().reverse()
  const query = normalizeSearchText(search)
  const filtered = items.filter(item =>
    (!direction || item.direction===direction) && (!account || item.cardId === account) && item.timestamp.startsWith(month)
    && (!scope || item.source === scope)
    && (!query || normalizeSearchText([item.title,item.detail, data.cards.find(c=>c.id===item.cardId)?.card_name].join(' ')).includes(query)))
  function reset() {
    setDirection('')
    setSearch('')
    setMonth('')
    setAccount('')
    setScope('')
    setLimit(25)
  }
  return <section className="v-tile v-time">
    <div className="v-heading"><h2>Son hareketler</h2><button aria-label="Listeyi yenile" className="shell-tool" disabled={loading} onClick={refresh}><RefreshCw size={18}/></button></div>
    <div className="v-options" role="group" aria-label="Hareket görünümü">
      {[['','Tümü'],['account_ledger','Hesap'],['card_ledger','Kart'],['transaction_history','İşlemler'],['categories','Kategori']].map(([id,label]) =>
        <button key={id} aria-pressed={scope === id} onClick={() => { reset(); setScope(id) }}>{label}</button>)}
    </div>
    {scope === 'categories' ? <CategorySpendingChart data={data}/> : <>
      <label className="v-search"><Search size={17}/><input type="search" aria-label="Hareket ara" placeholder="Açıklama veya işlem ara" value={search} onChange={event => {setSearch(event.target.value); setLimit(25)}}/></label>
      <details className="v-refine">
        <summary>Filtreler{[month,account,direction].filter(Boolean).length>0 && ' · '+[month,account,direction].filter(Boolean).length+' etkin'}</summary>
      <div className="v-filter">
        <select aria-label="Hareket yönü" value={direction} onChange={event=>{setDirection(event.target.value);setLimit(25)}}>
          <option value="">Tüm yönler</option><option value="inflow">Giriş</option><option value="outflow">Çıkış</option>
        </select>
        {scope !== 'transaction_history' && <select aria-label="Hesap veya kart" value={account} onChange={event => {setAccount(event.target.value); setLimit(25)}}>
          <option value="">Tüm hesap ve kartlar</option>
          {data.cards.filter(card => items.some(item => item.cardId === card.id && (!scope || item.source === scope))).map(card =>
            <option key={card.id} value={card.id}>{card.bank_name} · {card.card_name}</option>)}
        </select>}
        <select aria-label="Hareket ayı" value={month} onChange={event => {setMonth(event.target.value); setLimit(25)}}>
          <option value="">Tüm aylar</option>
          {months.map(m => <option key={m} value={m}>{new Date(m+'-01T12:00:00').toLocaleDateString('tr-TR',{month:'long',year:'numeric'})}</option>)}
        </select>
      </div>
      </details>
      {(search||month||account||direction) && <div className="v-range"><span role="status">{filtered.length} sonuç</span><button onClick={reset}>Temizle</button></div>}
      {failed && <p role="alert">Bazı hareketler alınamadı. Listeyi yenile.</p>}
      {loading ? <p role="status">Hareketler yükleniyor…</p> : <>
        {!filtered.length && <p>Bu seçimde hareket yok. <button className="text-primary font-semibold" onClick={reset}>Filtreleri temizle</button></p>}
        {[...groupByDate(filtered.slice(0,limit))].map(([day, rows]) => <div key={day}>
          <h3>{formatDate(day)}</h3>
          {rows.map(item => {
            const Icon = item.direction === 'inflow' ? ArrowDownLeft : item.direction === 'outflow' ? ArrowUpRight : ReceiptText
            const card = data.cards.find(c => c.id === item.cardId)
            return <details key={item.id}>
              <summary className="v-row"><span className="v-icon"><Icon size={17}/></span>
                <span className="v-label">{maskText(item.title)}<small>{maskText(card?.card_name ?? sources[item.source])}</small></span>
                {item.amountTL != null && <strong>{item.direction === 'inflow' ? '+' : item.direction === 'outflow' ? '−' : ''}{formatAmount(Math.abs(item.amountTL))}</strong>}
                <ChevronDown size={16} className="v-chevron"/>
              </summary>
              <p>{maskText(item.detail || sources[item.source])} · {formatDate(day)}</p>
              {card && <Link className="text-sm font-semibold text-primary" to={'/kartlar?section='+(card.card_type === 'banka_karti' ? 'hesaplar' : 'kartlar')+'&card='+card.id}>Kaynağa git →</Link>}
            </details>
          })}
        </div>)}
        {filtered.length > limit && <button className="min-h-11 text-primary" onClick={() => setLimit(limit+25)}>Daha fazla göster ({filtered.length-limit})</button>}
        <p>Hesap ve kart defterlerinin her birinden son 200 kayıt taranır. Daha eski hareketler için <Link className="underline" to="/?bolum=hesaplar">Hesaplarım</Link> bölümünü aç.</p>
      </>}
    </>}
  </section>
}
