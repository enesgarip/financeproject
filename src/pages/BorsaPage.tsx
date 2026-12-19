import { Link, useSearchParams } from 'react-router'
import { TrendingUp } from 'lucide-react'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useCrudRows } from '../app/useCrudRows'
import { CrudPage, type FormField } from '../components/CrudPage'
import { RatesBanner } from '../components/finance/RatesBanner'
import { HeroNumber, LineGroup, LineRow, SERIT_TEXT } from '../components/serit'
import { QueryError } from '../components/ui/query-error'
import { Badge } from '../components/ui/badge'
import { Input } from '../components/ui/input'
import { Button } from '../components/ui/button'
import { useBalancePrivacy } from '../hooks/useBalancePrivacy'
import { useStockPrices } from '../hooks/useStockPrices'
import { fetchStockHistory, normalizeTicker, type StockHistory, type StockPrices } from '../lib/stockQuotesClient'
import type { Asset, StockTrade, StockTradeKind } from '../types/database'
import { dateInputValue, formatDate } from '../utils/date'
import { formatCurrency, formatNumber, formatPercent, parseNativeNumber } from '../utils/formatCurrency'
import { sumTL } from '../utils/money'
import {
  annotateRealized,
  closeOnOrBefore,
  historyRangeFor,
  projectStockPositions,
  stockLedgerDrift,
  stockPeriodPerformance,
  valueStockPosition,
} from '../utils/stockLedger'

/**
 * Borsa: hisse işlem defteri + portföy performansı (Altın sayfasının ikizi).
 *
 * Pozisyonun kanonik kaynağı Varlıklar'daki Hisse satırı (hedef kaynağı, net
 * değer, canlı senkron onu okur); defter TARİHÇEDİR. Ortalama maliyet,
 * gerçekleşmiş/gerçekleşmemiş K/Z ve dönem getirisi `utils/stockLedger`'da
 * saf hesaplanır; bu sayfa yalnız veri toplar ve gösterir.
 *
 * Dönem başı değeri için tarihsel kapanış `bist-quote` + `range` ile gelir
 * (`fetchStockHistory`); fiyatı olmayan sembol sonuçtan düşülmez, uyarı olur.
 *
 * Elle girilen işlem YALNIZ defteri besler (nakit/varlık değişmez) — geçmişi
 * geri doldurmak için. Bugünkü al/sat Varlıklar'daki Al/Sat'tan yapılır; RPC
 * defter satırını kendisi yazar.
 */

const KIND_LABELS: Record<StockTradeKind, string> = { buy: 'Alış', sell: 'Satış', opening: 'Açılış' }

const tradeFields: FormField[] = [
  { name: 'symbol', label: 'BIST sembolü (örn. THYAO)', type: 'text', required: true },
  {
    name: 'kind',
    label: 'İşlem türü',
    type: 'select',
    options: [
      { label: 'Alış', value: 'buy' },
      { label: 'Satış', value: 'sell' },
      { label: 'Açılış pozisyonu (geçmişi bilinmeyen)', value: 'opening' },
    ],
  },
  { name: 'trade_date', label: 'Tarih', type: 'date', required: true },
  { name: 'quantity', label: 'Adet', type: 'number', min: '0.0001', step: '0.0001', required: true },
  {
    name: 'unit_price',
    label: 'Birim fiyat (₺/adet)',
    type: 'number',
    min: '0',
    step: '0.0001',
    hint: (values) => (values.kind === 'opening' ? 'Boş bırakırsan adet sayılır, maliyet tabanına girmez.' : 'Alışta ödenen, satışta alınan birim fiyat.'),
  },
  { name: 'fee', label: 'Komisyon (₺)', type: 'number', min: '0', step: '0.01', hint: () => 'Alışta maliyete eklenir, satışta hasılattan düşer.' },
  { name: 'note', label: 'Not', type: 'textarea' },
]

type PeriodKey = 'all' | '1m' | '3m' | 'ytd' | '1y' | 'custom'
const PERIOD_LABELS: Record<PeriodKey, string> = { all: 'Baştan beri', '1m': '1 ay', '3m': '3 ay', ytd: 'Bu yıl', '1y': '1 yıl', custom: 'Özel' }

function shiftMonths(date: Date, months: number): string {
  const d = new Date(date)
  d.setMonth(d.getMonth() - months)
  return dateInputValue(d)
}

function periodStart(key: PeriodKey, custom: string, now: Date): string | null {
  if (key === 'all') return null
  if (key === 'custom') return custom || null
  if (key === 'ytd') return `${now.getFullYear() - 1}-12-31`
  return shiftMonths(now, key === '1m' ? 1 : key === '3m' ? 3 : 12)
}

function optionalNumber(formData: FormData, name: string): number | null {
  const raw = String(formData.get(name) ?? '').trim()
  return raw ? parseNativeNumber(raw) : null
}

// ON DELETE SET NULL geçmişi korur. Aynı sembol yeniden alınsa bile eski lotları taşıma.
function portfolioTrades(rows: StockTrade[], assets: Asset[]) {
  const symbols = new Map(assets.map(asset => [asset.id, asset.symbol]))
  return rows.filter(row => row.asset_id != null && symbols.get(row.asset_id) === row.symbol)
}

function validateTrade(formData: FormData, rows: StockTrade[], editing: StockTrade | null): Record<string, string> {
  const errors: Record<string, string> = {}
  if (String(formData.get('trade_date')) > dateInputValue(new Date())) errors.trade_date = 'Geçmiş işlem tarihi gelecekte olamaz.'
  const symbol = normalizeTicker(String(formData.get('symbol') ?? ''))
  if (!symbol) errors.symbol = 'Sembol 1-10 harf/rakam olmalı (örn. THYAO).'
  const quantity = parseNativeNumber(formData.get('quantity'))
  if (quantity <= 0) errors.quantity = 'Adet 0’dan büyük olmalı.'
  const kind = formData.get('kind')
  if (kind === 'sell') {
    const price = String(formData.get('unit_price') ?? '').trim()
    if (!price) errors.unit_price = 'Satışta birim fiyat gerekli (gerçekleşen kâr bundan hesaplanır).'
    if (symbol && quantity > 0) {
      const others = editing ? rows.filter((row) => row.id !== editing.id) : rows
      const held = projectStockPositions(others).get(symbol)?.quantity ?? 0
      if (quantity > held) errors.quantity = `${symbol} olarak defterde ${formatNumber(held)} adet var; bundan fazlasını satamazsın.`
    }
  }
  return errors
}

/** Baştan beri + dönem özeti; fiyat/tarihçe toplayıp saf util'e sorar. */
function BorsaOverview({
  trades,
  assets,
  prices,
}: {
  trades: StockTrade[]
  assets: Asset[]
  prices: StockPrices
}) {
  const { formatAmount, hidden } = useBalancePrivacy()
  const [period, setPeriod] = useState<PeriodKey>('all')
  const [customStart, setCustomStart] = useState(() => shiftMonths(new Date(), 6))
  const [history, setHistory] = useState<{ range: string; data: StockHistory }>({ range: '', data: {} })

  const today = dateInputValue(new Date())
  const start = periodStart(period, customStart, new Date())
  const symbols = useMemo(() => Array.from(new Set(trades.map((row) => row.symbol))).sort(), [trades])
  const symbolsKey = symbols.join(',')
  const range = start ? historyRangeFor(start) : null
  const historyKey = range ? `${range}:${symbolsKey}` : ''

  useEffect(() => {
    if (!historyKey || !range) return
    let active = true
    void fetchStockHistory(symbols, range).then((data) => {
      if (active) setHistory({ range: historyKey, data })
    })
    return () => {
      active = false
    }
    // symbols dizisi her render'da yeni; anahtar semboller + pencereyi kapsar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [historyKey])

  const positions = useMemo(() => projectStockPositions(trades.filter(row => row.trade_date <= today)), [trades, today])
  const valuations = useMemo(
    () => symbols.flatMap((symbol) => {
      const position = positions.get(symbol)
      return position && (position.quantity > 0 || position.realized !== 0) ? [valueStockPosition(position, prices[symbol])] : []
    }),
    [positions, prices, symbols],
  )
  const drift = useMemo(() => stockLedgerDrift(positions, assets.filter((a) => a.category === 'Hisse')), [positions, assets])

  const pricesAtStart: Record<string, number | null> = {}
  if (start && history.range === historyKey) {
    for (const symbol of symbols) pricesAtStart[symbol] = closeOnOrBefore(history.data[symbol], start)
  }
  const perf = stockPeriodPerformance(trades, { start, end: today, pricesAtStart, pricesAtEnd: prices })
  const historyPending = Boolean(start) && history.range !== historyKey

  const portfolioValue = valuations.every((v) => v.value !== null || v.position.quantity === 0)
    ? sumTL(valuations.map((v) => v.value ?? 0))
    : null
  const totalCost = sumTL(valuations.map((v) => v.position.costBasis))
  const totalRealized = sumTL(valuations.map((v) => v.position.realized))
  const totalUnrealized = valuations.every((v) => v.unrealized !== null || v.position.quantity === 0)
    ? sumTL(valuations.map((v) => v.unrealized ?? 0))
    : null
  const missingPrices = [...new Set([...perf.missingStartPrices, ...perf.missingEndPrices])]

  if (trades.length === 0) return null

  return (
    <section aria-label="Hisse portföyü" className="space-y-4">
      <div className="overflow-hidden rounded-2xl border border-line-strong bg-raised">
        <div className="border-b border-line bg-primary/5 p-5 sm:p-6">
          <HeroNumber label="Portföy değeri" value={portfolioValue} unavailable={portfolioValue === null}
            description={portfolioValue === null ? 'Güncel fiyat bekleniyor.' : `${symbols.length} sembol · ${trades.length} kayıtlı işlem`} />
        </div>

        <dl className="grid grid-cols-2 gap-4 p-5 sm:grid-cols-3 sm:px-6">
          {[
            { label: 'Elde kalanların maliyeti', value: totalCost },
            { label: 'Satışlardan kâr/zarar', value: totalRealized },
            { label: 'Elde kalanların kâr/zararı', value: totalUnrealized },
          ].map(({ label, value }) => (
            <div key={label} className="min-w-0">
              <dt className="text-xs font-medium text-ink-muted">{label}</dt>
              <dd className="serit-num mt-1 break-words text-sm font-semibold">{value === null ? 'Fiyat bekleniyor' : formatAmount(value)}</dd>
            </div>
          ))}
        </dl>
      </div>

      {drift.length > 0 ? (
        <p className="rounded-lg bg-warning/8 px-3 py-2 text-[12.5px] ring-1 ring-warning/20" style={{ color: SERIT_TEXT.warning }}>
          Defter ile Varlıklar satırı uyuşmuyor:{' '}
          {drift.map((d) => hidden ? d.symbol : `${d.symbol} defterde ${formatNumber(d.ledger)}, varlıkta ${formatNumber(d.asset)} adet`).join(' · ')}.
          Geçmiş işlemleri girdiysen açılış satırını sil; Varlıklar satırı bugünkü pozisyonu taşır ve elle düzeltilir.
        </p>
      ) : null}

      <div className="rounded-2xl border border-line-strong bg-raised p-5 sm:p-6">
        <h2 className="font-display text-base font-bold text-ink">Sembol bazında pozisyonlar</h2>
        {valuations.length === 0 ? <p className="mt-2 text-sm text-ink-muted">Gösterilecek pozisyon yok.</p> : null}
        <LineGroup className="mt-3">
          {valuations.map(({ position, price, value, unrealized, unrealizedPct }) => (
            <LineRow
              key={position.symbol}
              title={position.symbol}
              subtitle={[
                `${hidden ? '••••' : formatNumber(position.quantity)} adet`,
                position.avgCost === null ? 'maliyet kaydı yok' : `ort. maliyet ${formatAmount(position.avgCost)}`,
                price === null ? 'fiyat yok' : `güncel fiyat ${formatCurrency(price)}`,
                position.realized !== 0 ? `satışlardan ${formatAmount(position.realized)}` : null,
              ].filter(Boolean).join(' · ')}
              amount={value ?? undefined}
              trailing={unrealized === null ? undefined : (
                <span className="text-xs text-ink-muted">
                  Kâr/zarar <strong className="serit-num font-semibold">{formatAmount(unrealized)}</strong>
                  {hidden || unrealizedPct === null ? '' : ` (${formatPercent(unrealizedPct, { signed: true })})`}
                </span>
              )}
            />
          ))}
        </LineGroup>
      </div>

      <div className="rounded-2xl border border-line-strong bg-raised p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-base font-bold text-ink">Dönem performansı</h2>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Dönem">
            {(Object.keys(PERIOD_LABELS) as PeriodKey[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setPeriod(key)}
                aria-pressed={period === key}
                className={`min-h-11 rounded-lg px-2.5 text-xs font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${period === key ? 'bg-primary text-primary-foreground' : 'bg-page text-ink-muted hover:text-ink'}`}
              >
                {PERIOD_LABELS[key]}
              </button>
            ))}
          </div>
        </div>
        {period === 'custom' ? (
          <label className="mt-2 block text-xs font-semibold text-ink-muted">
            Başlangıç tarihi
            <Input type="date" value={customStart} onChange={(event) => setCustomStart(event.target.value)} className="mt-1 max-w-xs" aria-label="Dönem başlangıcı" />
          </label>
        ) : null}

        <div className="mt-4 rounded-xl bg-page px-4 py-3">
          <p className="text-xs font-medium text-ink-muted">Toplam kâr/zarar</p>
          <p className="serit-num mt-1 break-words text-lg font-semibold">
            {historyPending ? 'Fiyatlar yükleniyor…' : missingPrices.length ? 'Hesaplanamadı' : formatAmount(perf.gain)}
            {hidden || historyPending || missingPrices.length || perf.gainPct === null ? '' : ` (${formatPercent(perf.gainPct, { signed: true })})`}
          </p>
        </div>
        {!historyPending && missingPrices.length > 0 ? (
          <p className="mt-2 text-xs font-semibold" style={{ color: SERIT_TEXT.warning }}>
            Fiyatı bulunamayan sembol: {missingPrices.join(', ')}
          </p>
        ) : null}
        <details key={period} open={period !== 'all'} className="mt-2"><summary className="min-h-11 cursor-pointer py-3 text-xs font-semibold text-primary">{period === 'all' ? 'İşlem toplamları ve hesap ayrıntısı' : 'Dönem hesap ayrıntısı'}</summary><div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-xs sm:grid-cols-3">
          {start ? (
            <div>
              <p className="text-ink-muted">Dönem başı ({formatDate(start)})</p>
              <p className="font-black tabular-nums text-ink">{historyPending ? '…' : perf.missingStartPrices.length ? 'Fiyat eksik' : formatAmount(perf.startValue)}</p>
            </div>
          ) : null}
          <div>
            <p className="text-ink-muted">Alımlar</p>
            <p className="font-black tabular-nums text-ink">{formatAmount(perf.buys)}</p>
          </div>
          <div>
            <p className="text-ink-muted">Satışlar</p>
            <p className="font-black tabular-nums text-ink">{formatAmount(perf.sells)}</p>
          </div>
          <div>
            <p className="text-ink-muted">Bugünkü değer</p>
            <p className="font-black tabular-nums text-ink">{perf.missingEndPrices.length ? 'Fiyat eksik' : formatAmount(perf.endValue)}</p>
          </div>
          <div>
            <p className="text-ink-muted">Gerçekleşmiş (dönemde)</p>
            <p className="font-black tabular-nums text-ink">{formatAmount(perf.realized)}</p>
          </div>
        </div>
        <p className="mt-2 text-[11px] text-ink-muted">
          Kazanç = bugünkü değer − dönem başı değer − alımlar + satışlar; yüzde tabanı dönem başı + alımlar. Dönemdeki alım kazanç sayılmaz.
        </p>
        </details>
      </div>
    </section>
  )
}

function TradeCard({ trade, realized, menu }: { trade: StockTrade; realized: number | null; menu: ReactNode }) {
  const { formatAmount, hidden } = useBalancePrivacy()
  const total = trade.unit_price == null ? null : trade.quantity * trade.unit_price + (trade.kind === 'sell' ? -trade.fee : trade.fee)
  return (
    <article className="rounded-2xl border border-line-strong p-4 transition-all duration-250 hover:-translate-y-0.5 min-[390px]:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
            <TrendingUp className="size-5" />
          </div>
          <div className="min-w-0">
            <h2 className="truncate text-base font-black text-ink">{trade.symbol}</h2>
            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
              <span>{formatDate(trade.trade_date)}</span>
              {trade.asset_id === null && <span>Yalnızca geçmişte</span>}
              <Badge variant={trade.kind === 'sell' ? 'destructive' : trade.kind === 'opening' ? 'warning' : 'secondary'}>{KIND_LABELS[trade.kind]}</Badge>
              {trade.source === 'trade_rpc' ? <Badge variant="secondary">Al/Sat</Badge> : null}
            </div>
          </div>
        </div>
        {menu}
      </div>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-x-6 gap-y-2 text-sm">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">Adet × fiyat</p>
          <p className="mt-0.5 font-mono font-bold tabular-nums text-ink">
            {hidden ? '••••' : formatNumber(trade.quantity)} × {trade.unit_price == null ? '—' : formatAmount(trade.unit_price)}
            {trade.fee > 0 ? <span className="text-ink-muted"> · komisyon {formatAmount(trade.fee)}</span> : null}
          </p>
        </div>
        <div className="text-right">
          <p className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">{trade.kind === 'sell' ? 'Hasılat' : 'Maliyet'}</p>
          <p className="mt-0.5 font-mono text-lg font-black tabular-nums text-ink">{total === null ? 'kayıtsız' : formatAmount(total)}</p>
        </div>
      </div>
      {trade.kind === 'sell' && realized !== null ? (
        <p className={`mt-2 text-xs font-bold ${realized >= 0 ? 'text-success' : 'text-destructive'}`}>
          Gerçekleşmiş K/Z: {realized > 0 ? '+' : ''}{formatAmount(realized)}
        </p>
      ) : null}
      {trade.note ? <p className="mt-2 text-xs italic text-ink-muted">{trade.note}</p> : null}
    </article>
  )
}

export function BorsaPage() {
  const [stockParams] = useSearchParams()
  const [showHistory, setShowHistory] = useState(() => stockParams.get('new') === '1')
  const { hidden } = useBalancePrivacy()
  const assetsQuery = useCrudRows('assets', 'created_at', false)
  const assets: Asset[] = useMemo(() => (assetsQuery.data ?? []) as Asset[], [assetsQuery.data])
  const stockAssets = useMemo(() => assets.filter((asset) => asset.category === 'Hisse'), [assets])

  function tradeAssetId(symbol: string, editing: StockTrade | null) {
    if (editing && editing.symbol === symbol) return editing.asset_id
    return stockAssets.find(asset => asset.symbol === symbol)?.id ?? null
  }

  if (assetsQuery.isError) return <QueryError title="Varlıklar yüklenemedi" message="Hisse karşılaştırması için varlık kayıtları gerekli." onRetry={() => void assetsQuery.refetch()} />
  if (assetsQuery.isPending) return <p role="status">Varlıklar yükleniyor…</p>
  return (
    <CrudPage
      table="stock_trades"
      showList={showHistory}
      showToolbar={showHistory}
      pageTitle="Hisseler"
      pageLabel="Yatırım"
      pageDescription="Hisse alım-satım defteri; ortalama maliyet, gerçekleşmiş ve gerçekleşmemiş kâr/zarar, seçtiğin dönemin getirisi."
      addLabel="Geçmiş işlem ekle"
      fields={tradeFields}
      orderBy="trade_date"
      orderAscending={false}
      emptyTitle="Henüz hisse işlemi yok"
      emptyDescription={`Geçmiş işlem ekleyerek alış ve satışlarını kayda geçir. Bugünkü alım ve satımları Varlık kayıtları üzerinden yapabilirsin.${stockAssets.length > 0 ? ` Varlıklar'da ${stockAssets.map((a) => `${hidden ? '••••' : formatNumber(a.amount)} ${a.symbol ?? a.name}`).join(', ')} kayıtlı.` : ''}`}
      validateForm={(formData, _values, editing, rows) => {
        const symbol = normalizeTicker(String(formData.get('symbol') ?? '')) ?? ''
        const ledger = tradeAssetId(symbol, editing) === null
          ? rows.filter(row => row.asset_id === null)
          : portfolioTrades(rows, stockAssets)
        return validateTrade(formData, ledger, editing)
      }}
      getInitialValues={(row?: StockTrade) => ({
        symbol: row?.symbol ?? (stockAssets[0]?.symbol ?? ''),
        kind: row?.kind ?? 'buy',
        trade_date: row?.trade_date ?? dateInputValue(new Date()),
        quantity: row?.quantity ?? 1,
        unit_price: row?.unit_price ?? '',
        fee: row?.fee ?? 0,
        note: row?.note ?? '',
      })}
      mapForm={(formData, userId, editing) => {
        const symbol = normalizeTicker(String(formData.get('symbol') ?? '')) ?? ''
        return {
          user_id: userId,
          asset_id: tradeAssetId(symbol, editing),
          symbol,
          kind: (formData.get('kind') as StockTradeKind) || 'buy',
          trade_date: String(formData.get('trade_date') ?? ''),
          quantity: parseNativeNumber(formData.get('quantity')),
          unit_price: optionalNumber(formData, 'unit_price'),
          fee: optionalNumber(formData, 'fee') ?? 0,
          source: (editing as StockTrade | null)?.source === 'trade_rpc' ? 'trade_rpc' : 'manual',
          note: String(formData.get('note') ?? '') || null,
        }
      }}
      renderBeforeList={({ loading, rows, reload }) => {
        const trades = rows as StockTrade[]
        return (
          <div className="space-y-4">
            <div hidden aria-hidden="true"><RatesBanner onSynced={reload} /></div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div role="group" aria-label="Hisseler görünümü" className="grid w-fit max-w-full grid-cols-2 gap-1 rounded-xl border border-line bg-track p-1">
                <Button type="button" variant="ghost" aria-pressed={!showHistory} className="px-3 aria-pressed:border-line aria-pressed:bg-raised aria-pressed:text-primary" onClick={() => setShowHistory(false)}>Pozisyonlar</Button>
                <Button type="button" variant="ghost" aria-pressed={showHistory} className="px-3 aria-pressed:border-line aria-pressed:bg-raised aria-pressed:text-primary" onClick={() => setShowHistory(true)}>İşlem geçmişi</Button>
              </div>
              <Button asChild variant="outline"><Link to="/varliklar?view=records">Al / Sat kaydet →</Link></Button>
            </div>
            {showHistory ? <p className="text-sm text-ink-muted">Varlık kaydına bağlı olmayan işlemler yalnızca geçmişte görünür. Hesabı ve varlık bakiyesini birlikte işlemek için Al / Sat kaydet’i kullan.</p> : (
              <p className="text-xs text-ink-muted">BIST fiyatları yaklaşık 15 dakika gecikmelidir.</p>
            )}
            {!loading && !showHistory && trades.length === 0 ? (
              <section className="rounded-2xl border border-line-strong bg-raised p-5">
                <h2 className="font-display text-base font-bold text-ink">Henüz hisse işlemi yok</h2>
                <p className="mt-1 text-sm text-ink-muted">Kayıtlı alış ve satışlar geldikçe pozisyon ve dönem getirisi burada hesaplanır.</p>
              </section>
            ) : null}
            <div hidden={showHistory}>{!loading ? <BorsaSection trades={trades} assets={stockAssets} comparisonPending={assetsQuery.isFetching} /> : null}</div>
          </div>
        )
      }}
      renderTitle={(row) => `${row.symbol} ${KIND_LABELS[row.kind].toLocaleLowerCase('tr-TR')}`}
      renderSubtitle={(row) => formatDate(row.trade_date)}
      renderDetails={(row) => [`Adet: ${formatNumber(row.quantity)}`]}
      renderCard={(row, { menu, rows }) => {
        const trade = row as StockTrade
        const realized = annotateRealized(trade.asset_id === null ? rows.filter(row => row.asset_id === null) : portfolioTrades(rows, stockAssets)).find((r) => r.trade === trade)?.realized ?? null
        return <TradeCard trade={trade} realized={realized} menu={menu} />
      }}
    />
  )
}

/** Canlı fiyatları defterdeki sembollerden toplar; overview'a geçirir. */
function BorsaSection({ trades: history, assets, comparisonPending }: { trades: StockTrade[]; assets: Asset[]; comparisonPending: boolean }) {
  // CrudPage'in sorgusuyla aynı cache: yeni varlıklar eski defterle kıyaslanmaz.
  const trades = useMemo(() => portfolioTrades(history, assets), [history, assets])
  const tradesQuery = useCrudRows('stock_trades', 'trade_date', false)
  const symbols = useMemo(() => Array.from(new Set([...trades.map((row) => row.symbol), ...assets.map((a) => a.symbol).filter((s): s is string => Boolean(s))])), [trades, assets])
  const prices = useStockPrices(symbols)
  if (comparisonPending || tradesQuery.isFetching) return <p role="status">Portföy kayıtları güncelleniyor…</p>
  if (history.length && !trades.length) return (
    <section className="rounded-2xl border border-line-strong bg-raised p-5">
      <h2 className="font-display text-base font-bold text-ink">Portföye bağlı işlem yok</h2>
      <p className="mt-1 text-sm text-ink-muted">Varlık kaydına bağlı olmayan işlemleri İşlem geçmişi sekmesinde görebilirsin.</p>
    </section>
  )
  return <BorsaOverview trades={trades} assets={assets} prices={prices} />
}
