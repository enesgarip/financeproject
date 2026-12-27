import { useAuth } from '../../auth/useAuth'
import { RefreshCw, TrendingUp, TriangleAlert } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { useMarketRates } from '../../hooks/useMarketRates'
import { formatSnapshotAge } from '../../utils/marketRates'
import { syncAutoValuedRows } from '../../utils/valuationSync'

function formatAsOf(iso: string | null): string {
  if (!iso) return 'bilinmiyor'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return 'bilinmiyor'
  return new Intl.DateTimeFormat('tr-TR', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

/**
 * Live FX/gold rate status strip shown above auto-valued lists.
 *
 * Beyond display, it keeps stored TRY values in sync: whenever the snapshot
 * changes (initial load or a manual refresh) it recomputes the user's
 * auto-valued rows and, when something actually changed, asks the host page to
 * reload via `onSynced`.
 */
export function RatesBanner({ onSynced, note }: { onSynced?: () => void | Promise<void>; note?: string }) {
  const { user } = useAuth()
  const { asOf, loading, error, source, isStale, snapshot, refresh } = useMarketRates()

  const onSyncedRef = useRef(onSynced)

  useEffect(() => {
    onSyncedRef.current = onSynced
  }, [onSynced])

  useEffect(() => {
    if (!snapshot || !user) return
    let active = true
    void syncAutoValuedRows(snapshot, user).then((result) => {
      if (active && result.updated > 0) void onSyncedRef.current?.()
    }).catch(() => { /* Kur yenilemede tekrar denenir. */ })
    return () => { active = false }
  }, [snapshot, user])

  const offline = source === 'cache' || isStale
  const noData = !snapshot
  const ageLabel = formatSnapshotAge(snapshot)

  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 rounded-2xl border border-line-strong bg-raised px-3.5 py-2.5">
      <div className="flex min-w-0 items-center gap-2.5">
        <span
          className={`grid size-8 shrink-0 place-items-center rounded-xl ${
            offline || noData ? 'bg-warning/12 text-warning' : 'bg-success/12 text-success'
          }`}
        >
          {offline || noData ? <TriangleAlert className="size-4" /> : <TrendingUp className="size-4" />}
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <p className="text-sm font-semibold text-ink">Canlı altın & döviz kuru</p>
            {/* Bayat kur varlık değerlerini sessizce yanlış gösterir; açık rozetle uyar. */}
            {noData || offline ? (
              <span className="shrink-0 rounded-md bg-warning/15 px-1.5 py-0.5 text-[11px] font-bold text-warning ring-1 ring-warning/25">
                {noData
                  ? 'Kur yok'
                  : source === 'cache'
                    ? `Çevrimdışı kopya${ageLabel ? ` · ${ageLabel}` : ''}`
                    : `Güncellenemedi${ageLabel ? ` · ${ageLabel}` : ''}`}
              </span>
            ) : null}
          </div>
          <p className="text-xs text-ink-muted">
            {noData ? 'Kur verisi henüz yüklenmedi' : `truncgil.com · ${formatAsOf(asOf)}`}
          </p>
        </div>
      </div>
      <button
        type="button"
        onClick={() => void refresh()}
        disabled={loading}
        className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg border border-line-strong bg-raised px-3 py-1.5 text-xs font-semibold text-ink transition hover:bg-black/[.03] dark:hover:bg-white/[.04] active:scale-[0.97] disabled:opacity-50"
        aria-label="Kurları yenile"
      >
        <RefreshCw className={`size-3.5 ${loading ? 'animate-spin' : ''}`} />
        {loading ? 'Yenileniyor' : 'Yenile'}
      </button>
      {note ? <p className="col-span-2 break-words text-xs leading-relaxed text-ink-muted">{note}</p> : null}
      {error && !snapshot ? <span className="sr-only">{error}</span> : null}
    </div>
  )
}
