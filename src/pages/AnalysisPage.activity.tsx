import { v2 } from '../v2/enabled'
import { Timeline } from '../v2/Timeline'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowDownCircle, ArrowUpCircle, CreditCard, Landmark, Minus, PiggyBank, Receipt, RefreshCw, Repeat } from 'lucide-react'
import { formatDate } from '../utils/date'
import { useBalancePrivacy } from '../hooks/useBalancePrivacy'
import {
  buildActivityFeed,
  groupByDate,
  type ActivityFilter,
  type ActivityItem,
} from '../utils/activityFeed'
import { fetchRecentAccountLedgerEvents, fetchRecentCardLedgerEvents } from '../data/repositories/financePanelsRepo'
import type { AnalysisData } from '../utils/analysisView'
import { CategorySpendingChart } from './AnalysisPage.categories'
import { cn } from '../lib/utils'

const ICON_MAP: Record<ActivityItem['icon'], typeof CreditCard> = {
  card: CreditCard,
  account: Landmark,
  payment: Receipt,
  transfer: Repeat,
  loan: ArrowDownCircle,
  debt: ArrowUpCircle,
  asset: PiggyBank,
}

const FILTER_OPTIONS: { value: ActivityFilter; label: string }[] = [
  { value: 'all', label: 'Tümü' },
  { value: 'card_ledger', label: 'Kart borcu' },
  { value: 'account_ledger', label: 'Hesap' },
  { value: 'transaction_history', label: 'İşlemler' },
]

const PAGE_SIZE = 30

export function ActivityFeedPanel({ data, refreshHistory, refreshingHistory }: {
  data: AnalysisData
  refreshHistory: () => Promise<unknown>
  refreshingHistory: boolean
}) {
  const [categories, setCategories] = useState(false)
  const [account, setAccount] = useState('')
  const [filter, setFilter] = useState<ActivityFilter>('all')
  const [includeTechnical, setIncludeTechnical] = useState(false)
  const [cardLedger, setCardLedger] = useState<Awaited<ReturnType<typeof fetchRecentCardLedgerEvents>> | null>(null)
  const [accountLedger, setAccountLedger] = useState<Awaited<ReturnType<typeof fetchRecentAccountLedgerEvents>> | null>(null)
  const [loading, setLoading] = useState(true)
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE)

  const request = useRef<symbol | null>(null)
  const [unavailable, setUnavailable] = useState<string[]>([])
  const [loaded, setLoaded] = useState(false)
  const loadLedgers = useCallback(async () => {
    const id = Symbol()
    request.current = id
    setLoading(true)
    const [cl, al] = await Promise.allSettled([
      fetchRecentCardLedgerEvents(200),
      fetchRecentAccountLedgerEvents(200),
    ])
    if (id !== request.current) return
    const missing: string[] = []
    if (cl.status === 'fulfilled' && cl.value.ok) setCardLedger(cl.value)
    else missing.push('Kart')
    if (al.status === 'fulfilled' && al.value.ok) setAccountLedger(al.value)
    else missing.push('Hesap')
    setUnavailable(missing)
    setLoaded(true)
    setLoading(false)
  }, [])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadLedgers()
    return () => { request.current = null }
  }, [loadLedgers])

  const allItems = useMemo(() => {
    const cl = cardLedger?.ok ? cardLedger.data : []
    const al = accountLedger?.ok ? accountLedger.data : []
    return buildActivityFeed(cl, al, data.transactionHistory, data.cards, filter)
  }, [cardLedger, accountLedger, data.transactionHistory, data.cards, filter])

  const accounts = v2 ? [] : data.cards.filter(card => allItems.some(item => item.cardId === card.id))
  const activeAccount = accounts.some(card => card.id === account) ? account : ''
  const displayItems = useMemo(() => v2 ? [] : allItems.filter(item =>
    (!activeAccount || item.cardId === activeAccount) &&
    (includeTechnical || item.source !== 'card_ledger' || item.amountTL !== 0)
  ), [allItems, includeTechnical, activeAccount])
  const visibleItems = useMemo(() => displayItems.slice(0, visibleCount), [displayItems, visibleCount])
  const grouped = useMemo(() => groupByDate(visibleItems), [visibleItems])
  const partialError = unavailable.length > 0

  const ledgerItems = useMemo(() => v2 ? [
    ...buildActivityFeed(cardLedger?.ok ? cardLedger.data : [], [], [], data.cards, 'card_ledger'),
    ...buildActivityFeed([], accountLedger?.ok ? accountLedger.data : [], [], data.cards, 'account_ledger'),
  ].sort((a,b) => b.timestamp.localeCompare(a.timestamp)) : [], [cardLedger, accountLedger, data.cards])

  if (v2) return <Timeline ledgerItems={ledgerItems} items={allItems} data={data} loading={!loaded} refreshing={loaded && (loading || refreshingHistory)}
    unavailable={unavailable} refresh={() => { void loadLedgers(); void refreshHistory() }}/>

  return (
    <div className="col-span-full rounded-2xl border border-line-strong bg-raised p-4 ">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-lg font-bold text-ink">İşlem geçmişi</h2>
          <p className="text-sm text-ink-muted">Aktivite akışı</p>
        </div>
        <button
          type="button"
          onClick={() => void loadLedgers()}
          disabled={loading}
          className="tap-target rounded-md p-1.5 text-ink-muted hover:bg-black/[.03] dark:hover:bg-white/[.04] hover:text-ink transition"
          aria-label="Aktivite akışını yenile"
          title="Yenile"
        >
          <RefreshCw size={14} />
        </button>
      </div>

      <div className="mb-3 flex flex-wrap gap-1.5" role="group" aria-label="İşlem türü">
        {FILTER_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            type="button"
            aria-pressed={!categories && filter === opt.value}
            onClick={() => { setCategories(false); setAccount(''); setFilter(opt.value); setVisibleCount(PAGE_SIZE) }}
            className={cn(
              'min-h-11 rounded-lg px-3 text-xs font-semibold transition',
              !categories && filter === opt.value
                ? 'bg-primary text-primary-foreground'
                : 'text-ink-muted hover:bg-black/[.03] dark:hover:bg-white/[.04] hover:text-ink',
            )}
          >
            {opt.label}
          </button>
        ))}
        <button type="button" aria-pressed={categories} onClick={() => setCategories(true)}
          className="min-h-11 rounded-lg px-3 text-xs font-semibold text-ink-muted aria-pressed:bg-primary aria-pressed:text-primary-foreground">Kategori</button>
      </div>
      {categories ? <CategorySpendingChart data={data} /> : <>
      {accounts.length > 0 && <select aria-label="Hesap veya kart seç" value={activeAccount}
        onChange={event => { setAccount(event.target.value); setVisibleCount(PAGE_SIZE) }}
        className="mb-2 min-h-11 w-full rounded-xl border border-line bg-raised px-3 text-sm">
        <option value="">Tüm hareketler</option>
        {accounts.map(card => <option key={card.id} value={card.id}>{card.bank_name} · {card.card_name}</option>)}
      </select>}
      <label className="mb-3 flex min-h-11 items-center gap-2 text-sm text-ink-muted"><input type="checkbox" checked={includeTechnical} onChange={(event) => setIncludeTechnical(event.target.checked)} />Tutar değiştirmeyen kart hareketlerini de göster</label>
      {!loading && partialError ? <p role="alert" className="mb-3 rounded-lg border border-warning/25 bg-warning/8 p-3 text-sm text-warning">Bazı hesap veya kart hareketleri yüklenemedi. Akışı yenileyerek tekrar dene.</p> : null}
      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="h-10 animate-pulse rounded-lg bg-page" />
          ))}
        </div>
      ) : displayItems.length === 0 ? (
        partialError ? null : <p className="py-6 text-center text-sm text-ink-muted">{allItems.length > 0 ? 'Bu görünümde tutar değiştiren hareket yok.' : 'Seçilen işlem türünde kayıt yok.'}</p>
      ) : (
        <div className="space-y-4">
          {[...grouped.entries()].map(([date, items]) => (
            <div key={date}>
              <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-ink-muted">
                {formatDate(date)}
              </p>
              <div className="space-y-1">
                {items.map((item) => (
                  <ActivityRow key={item.id} item={item} />
                ))}
              </div>
            </div>
          ))}

          {visibleCount < displayItems.length ? (
            <button
              type="button"
              onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
              className="w-full rounded-lg border border-line-strong py-2 text-xs font-bold text-ink-muted hover:bg-black/[.03] dark:hover:bg-white/[.04] transition"
            >
              Daha fazla göster ({displayItems.length - visibleCount} kayıt)
            </button>
          ) : null}
        </div>
      )}
      </>}
    </div>
  )
}

function ActivityRow({ item }: { item: ActivityItem }) {
  const { formatAmount } = useBalancePrivacy()
  const Icon = ICON_MAP[item.icon] ?? Minus
  return (
    <div className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 hover:bg-black/[.03] dark:hover:bg-white/[.04] transition">
      <div className={cn(
        'grid h-7 w-7 shrink-0 place-items-center rounded-full',
        item.direction === 'inflow' ? 'bg-success/12 text-success' :
        item.direction === 'outflow' ? 'bg-destructive/12 text-destructive' :
        'bg-page text-ink-muted',
      )}>
        <Icon size={14} strokeWidth={2.2} />
      </div>

      <div className="min-w-0 flex-1">
        <p className="break-words text-xs font-semibold text-ink">{item.title}</p>
        {item.detail ? (
          <p className="break-words text-xs leading-relaxed text-ink-muted">{item.detail}</p>
        ) : null}
      </div>

      {item.amountTL != null ? (
        <span className={cn(
          'shrink-0 text-xs font-bold tabular-nums',
          item.direction === 'inflow' ? 'text-success' :
          item.direction === 'outflow' ? 'text-destructive' :
          'text-ink-muted',
        )}>
          {item.direction === 'inflow' ? '+' : item.direction === 'outflow' ? '−' : ''}
          {formatAmount(Math.abs(item.amountTL))}
        </span>
      ) : null}
    </div>
  )
}
