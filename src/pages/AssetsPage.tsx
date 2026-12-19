import { AssetBulkDelete, stockDeleteNotice } from './AssetsPage.bulkDelete'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { ArrowDownRight, ArrowUpRight, Banknote, Coins, Landmark, LineChart, Minus, Plus, ShieldCheck, TrendingUp, Wallet } from 'lucide-react'
import { useEffect, useMemo, useState, type ComponentType, type FormEvent } from 'react'
import { CrudPage, type FormField } from '../components/CrudPage'
import { type CompositionSlice } from '../components/charts/CompositionBar'
import { BreakdownBar, HeroNumber, LineGroup, LineRow } from '../components/serit'
import { buildVizColorMap, orderSlicesCanonically } from '../components/charts/vizPalette'
import { AssetUsageLabel } from '../components/finance/AssetUsageLabel'
import { AssetValueHistoryPanel } from '../components/finance/AssetValueHistoryPanel'
import { RatesBanner } from '../components/finance/RatesBanner'
import { Button } from '../components/ui/button'
import { ConfidenceBadge } from '../components/ui/confidence-badge'
import { QueryError } from '../components/ui/query-error'
import { useCrudRows } from '../app/useCrudRows'
import { useInvalidateFinanceSnapshot } from '../app/useFinanceSnapshot'
import { useMarketRates } from '../hooks/useMarketRates'
import { useStockPrices } from '../hooks/useStockPrices'
import { normalizeTicker, type StockPrices } from '../lib/stockQuotesClient'
import { assetTradeRequiresQuantity, submitAssetTrade, type AssetTradeDirection } from '../services/assetTrades'
import type { Asset, Card as FinanceCard } from '../types/database'
import { formatCurrency, formatNumber, formatPercent, parseNumber, parseNativeNumber } from '../utils/formatCurrency'
import { useBalancePrivacy } from '../hooks/useBalancePrivacy'
import { useAuth } from '../auth/useAuth'
import { useOperationResolution } from '../hooks/useOperationResolution'
import { GOLD_LEDGER_SOURCE } from '../utils/goldLedger'
import type { MarketRatesSnapshot } from '../utils/marketRates'
import { greaterThanTL, sumTL, roundTL } from '../utils/money'
import { valuationConfidence } from '../utils/dataConfidence'
import { assetRateSymbol, effectiveAssetValue, effectiveAssetValueWithSource, stockProfit, valueAsset, valueStock } from '../utils/valuation'
import { AssetTradeModal, type AssetTradeDraft } from './AssetsPage.tradeModal'

const categoryOptions: Asset['category'][] = ['Nakit', 'Altın', 'Fon', 'Hisse', 'Araç', 'BES', 'Diğer']
const formCategoryOptions = categoryOptions.filter((category) => category !== 'Altın')

/** Context passed to form fields: live FX rates + live BIST prices. */
type FieldCtx = { snapshot: MarketRatesSnapshot | null; stockPrices: StockPrices }

// Sorgu veri getirmeden önceki kararlı boş referans (bkz. CrudPage.EMPTY_ROWS).
const EMPTY_ACCOUNTS: never[] = []

/* Varlık sınıfı → renk + ikon.
   Renk kimlik taşır, durum değil: eskiden Nakit yeşil (=başarı), Altın amber
   (=uyarı) okunuyordu ve #fb923c/#2dd4bf koyu temaya uyum sağlamıyordu.
   Artık doğrulanmış kimlik slotları; "Diğer" kasıtlı nötr.
   "Banka" sentetik bir dilim ama kimliği var: eskiden var(--info) ile boyanıyordu
   ve slot-1 "Nakit" ile normal görüşte ΔE 9.3 kalıyordu (eşik 15) — yan yana iki
   mavi, üstelik anlamca da bitişik iki kavram. Artık kendi slotu var. */
const ASSET_ORDER = ['Nakit', 'Banka', 'Altın', 'Fon', 'Hisse', 'Araç', 'BES', 'Diğer'] as const
const ASSET_COLORS = buildVizColorMap(ASSET_ORDER, ['Diğer'])

const categoryMeta: Record<Asset['category'], { color: string; icon: ComponentType<{ className?: string }> }> = {
  Nakit: { color: ASSET_COLORS['Nakit'], icon: Banknote },
  Altın: { color: ASSET_COLORS['Altın'], icon: Coins },
  Fon:   { color: ASSET_COLORS['Fon'],   icon: LineChart },
  Hisse: { color: ASSET_COLORS['Hisse'], icon: TrendingUp },
  Araç:  { color: ASSET_COLORS['Araç'],  icon: Wallet },
  BES:   { color: ASSET_COLORS['BES'],   icon: ShieldCheck },
  Diğer: { color: ASSET_COLORS['Diğer'], icon: Landmark },
}

function isGoldLedgerAsset(row: Asset): boolean {
  return row.source === GOLD_LEDGER_SOURCE
}

function canTradeAsset(row: Asset): boolean {
  if (row.category === 'Altın' || isGoldLedgerAsset(row)) return false
  if (row.category === 'BES' || row.category === 'Araç') return false
  return true
}

/** A row is auto-valuable when its category maps to a market symbol or BIST ticker. */
function assetSupportsAuto(values: Record<string, string>): boolean {
  if (values.category === 'Altın') return true
  if (values.category === 'Hisse') return Boolean(values.symbol?.trim())
  return values.category === 'Nakit' && Boolean(values.currency) && values.currency !== 'TRY'
}

function assetIsAuto(values: Record<string, string>): boolean {
  return assetSupportsAuto(values) && values.valuation === 'auto'
}

/** Build the valuation-helper shape the pure functions expect from raw form values. */
function valuationInputFromForm(values: Record<string, string>): Pick<Asset, 'category' | 'unit' | 'currency' | 'amount' | 'symbol' | 'unit_cost'> {
  const category = (values.category as Asset['category']) ?? 'Nakit'
  const isGold = category === 'Altın'
  return {
    category,
    unit: isGold ? ((values.unit as Asset['unit']) || 'gram') : 'TRY',
    currency: category === 'Nakit' ? ((values.currency as Asset['currency']) || 'TRY') : null,
    amount: parseNativeNumber(values.amount),
    symbol: category === 'Hisse' ? (normalizeTicker(values.symbol) ?? null) : null,
    unit_cost: category === 'Hisse' ? parseNativeNumber(values.unit_cost) : null,
  }
}

function assetRateHint(values: Record<string, string>, context: unknown): string | null {
  const snapshot = (context as FieldCtx | null)?.snapshot ?? null
  if (!snapshot) return null
  const input = valuationInputFromForm(values)
  const symbol = assetRateSymbol(input)
  const rate = symbol ? snapshot.rates[symbol] : undefined
  if (!rate) return null
  const unitLabel = input.category === 'Altın' ? (input.unit === 'gram' ? 'gram' : 'çeyrek') : input.currency
  return `1 ${unitLabel} ≈ ${formatCurrency(rate.buying)} (canlı)`
}

function assetStockHint(values: Record<string, string>, context: unknown): string | null {
  const ticker = normalizeTicker(values.symbol)
  if (!ticker) return null
  const price = (context as FieldCtx | null)?.stockPrices?.[ticker]
  if (!price) return 'Kaydedince canlı fiyatla değerlenecek (BIST).'
  return `1 ${ticker} ≈ ${formatCurrency(price)} (canlı)`
}

const fields: FormField[] = [
  { name: 'name', label: 'Ad', type: 'text', required: true },
  {
    name: 'category',
    label: 'Kategori',
    type: 'select',
    options: formCategoryOptions.map((value) => ({ label: value, value })),
  },
  {
    name: 'symbol',
    label: 'BIST sembolü (örn. THYAO)',
    type: 'text',
    required: true,
    visibleWhen: { field: 'category', value: 'Hisse' },
    hint: assetStockHint,
  },
  {
    name: 'amount',
    label: 'Adet',
    type: 'number',
    min: '0',
    step: '1',
    required: true,
    visibleWhen: { field: 'category', value: 'Hisse' },
  },
  {
    name: 'unit_cost',
    label: 'Birim maliyet (₺/adet)',
    type: 'number',
    min: '0',
    step: '0.01',
    visibleWhen: { field: 'category', value: 'Hisse' },
    hint: () => 'Ortalama alış maliyetin — kâr/zarar bundan hesaplanır.',
  },
  {
    name: 'currency',
    label: 'Para birimi',
    type: 'select',
    options: [
      { label: 'Türk lirası (TRY)', value: 'TRY' },
      { label: 'Dolar (USD)', value: 'USD' },
      { label: 'Euro (EUR)', value: 'EUR' },
      { label: 'Pound (GBP)', value: 'GBP' },
    ],
    visibleWhen: { field: 'category', value: 'Nakit' },
  },
  {
    name: 'valuation',
    label: 'Değerleme',
    type: 'select',
    options: [
      { label: 'Otomatik (canlı fiyat)', value: 'auto' },
      { label: 'Manuel', value: 'manual' },
    ],
    visibleWhen: (values) => assetSupportsAuto(values),
  },
  {
    name: 'amount',
    label: 'Altın miktarı',
    type: 'number',
    min: '0',
    step: '0.01',
    required: true,
    visibleWhen: { field: 'category', value: 'Altın' },
    hint: assetRateHint,
  },
  {
    name: 'unit',
    label: 'Altın birimi',
    type: 'select',
    options: [
      { label: 'Gram', value: 'gram' },
      { label: 'Çeyrek (adet)', value: 'adet' },
    ],
    visibleWhen: { field: 'category', value: 'Altın' },
  },
  {
    name: 'amount',
    label: 'Döviz tutarı',
    type: 'number',
    min: '0',
    step: '0.01',
    required: true,
    visibleWhen: (values) => values.category === 'Nakit' && Boolean(values.currency) && values.currency !== 'TRY',
    hint: assetRateHint,
  },
  {
    name: 'estimated_value_try',
    label: 'Toplam değer (TRY)',
    type: 'number',
    min: '0',
    step: '0.01',
    required: true,
    visibleWhen: (values) => !assetIsAuto(values),
  },
  {
    name: 'estimated_value_try_preview',
    label: 'Güncel değer (otomatik)',
    type: 'computed',
    visibleWhen: (values) => assetIsAuto(values),
    compute: (values, context) => {
      const ctx = context as FieldCtx | null
      const input = valuationInputFromForm(values)
      return input.category === 'Hisse'
        ? valueStock(input, ctx?.stockPrices)
        : valueAsset(input, ctx?.snapshot)
    },
    formatComputed: (value) => (value === null ? 'Fiyat bekleniyor…' : formatCurrency(value)),
  },
  { name: 'usage_label', label: 'Kullanım amacı', type: 'select', options: [
    { label: 'Belirtilmedi', value: '' },
    { label: 'Harcanabilir', value: 'spendable' },
    { label: 'Acil durumda kullanılabilir', value: 'emergency' },
    { label: 'Uzun vadeli', value: 'long_term' },
  ], hint: () => 'Yalnızca etiket; harcanabilir tutar hesabını etkilemez.' },
  { name: 'note', label: 'Not', type: 'textarea' },
]

/** Side-effect-only child: keeps the parent's live BIST price map in sync with the loaded rows. */
function StockPriceSync({ rows, onPrices }: { rows: Asset[]; onPrices: (prices: StockPrices) => void }) {
  const symbols = rows.filter((row) => row.category === 'Hisse').map((row) => row.symbol)
  const prices = useStockPrices(symbols)
  useEffect(() => {
    onPrices(prices)
  }, [prices, onPrices])
  return null
}

function ProfitBadge({ profit, profitPct }: { profit: number; profitPct: number }) {
  const { formatAmount, hidden } = useBalancePrivacy()
  const up = profit >= 0
  return (
    <div className={`mt-3 flex items-center gap-1.5 rounded-xl border px-3 py-2 text-sm ${up ? 'border-success/20 bg-success/8 text-success' : 'border-destructive/20 bg-destructive/8 text-destructive'}`}>
      {up ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
      <span className="serit-num font-semibold tabular-nums">
        {hidden ? formatAmount(profit) : `${up ? '+' : ''}${formatAmount(profit)} (${formatPercent(profitPct, { signed: true })})`}
      </span>
    </div>
  )
}

function validateAssetForm(formData: FormData): Record<string, string> {
  const category = formData.get('category')
  if (category === 'Altın') return { category: 'Altın varlıkları artık Altın sekmesinden işlem olarak eklenir.' }
  return {}
}

function AssetsOverview({ rows, snapshot, stockPrices, bankCash, bankBalanceKnown }: { rows: Asset[]; snapshot: MarketRatesSnapshot | null; stockPrices: StockPrices; bankCash: number; bankBalanceKnown: boolean }) {
  const { formatAmount, hidden } = useBalancePrivacy()
  const navigate = useNavigate()
  const valueOf = (row: Asset) => effectiveAssetValue(row, snapshot, stockPrices)
  // Toplam, dashboard'daki "Toplam varlık" ile aynı tanımı kullanır (varlık
  // kayıtları + banka bakiyeleri); iki sayfa farklı toplam göstermesin.
  const total = sumTL([...rows.map(valueOf), bankCash])
  const categoryTotals = categoryOptions.map((category) => ({
    category,
    total: sumTL(rows.filter((row) => row.category === category).map(valueOf)),
  }))
  const cashTotal = sumTL([categoryTotals.find((item) => item.category === 'Nakit')?.total ?? 0, bankCash])
  const composition: CompositionSlice[] = orderSlicesCanonically(
    [
      ...categoryTotals.filter((item) => item.total !== 0).map((item) => ({
        name: item.category,
        value: item.total,
        color: categoryMeta[item.category].color,
      })),
      ...(bankBalanceKnown && bankCash !== 0 ? [{ name: 'Banka', value: bankCash, color: ASSET_COLORS['Banka'] }] : []),
    ],
    ASSET_ORDER,
  )

  const positiveSlices = composition.filter((slice) => slice.value > 0)
  const positiveTotal = sumTL(positiveSlices.map((slice) => slice.value))

  return (
    <div className="overflow-hidden rounded-2xl border border-line-strong bg-raised">
      <section aria-label="Varlık özeti" className="border-b border-line bg-primary/5 p-5 sm:p-6">
        <HeroNumber
          label="Toplam varlık"
          value={total}
          unavailable={!bankBalanceKnown}
          description={bankBalanceKnown ? <>Banka bakiyeleri ve kayıtlı varlıklar · Nakit ve banka <strong className="serit-num font-semibold text-ink">{formatAmount(cashTotal)}</strong></> : 'Toplam için banka bakiyeleri gerekiyor.'}
        />
      </section>
      <section aria-labelledby="varlik-dagilimi" className="p-5 sm:p-6">
        <h2 id="varlik-dagilimi" className="font-display text-base font-bold text-ink">Varlık dağılımı</h2>
        {composition.length === 0 ? <p className="mt-2 text-sm text-ink-muted">Dağılımda gösterilecek bir bakiye yok.</p> : null}
        {positiveSlices.length > 0 && !hidden ? (
          <div className="mt-4">
            <BreakdownBar segments={positiveSlices.map(({ name, value, color }) => ({ label: name, value, color, tone: 'neutral' }))} showValues={false} />
            {composition.some((slice) => slice.value < 0) ? <p className="mt-2 text-xs text-ink-muted">Dağılım payı pozitif bakiyeler üzerinden hesaplanır.</p> : null}
          </div>
        ) : null}
        <LineGroup className="mt-3">
          {composition.map(({ name, value, color }) => (
            <LineRow
              key={name}
              lead={<span aria-hidden="true" className="size-2 shrink-0 rounded-sm" style={{ background: color }} />}
              title={<>{name} <span aria-hidden="true" className="text-primary">›</span></>}
              onClick={() => navigate(name === 'Banka' ? '/kartlar?section=hesaplar' : `/varliklar?view=records&category=${encodeURIComponent(name)}`)}
              subtitle={name === 'Banka' ? 'Hesap bakiyeleri' : `${rows.filter((row) => row.category === name).length} kayıt`}
              amount={value}
              trailing={value > 0 && !hidden ? <span className="serit-num text-xs text-ink-muted">{formatPercent(value / positiveTotal * 100)} pay</span> : undefined}
            />
          ))}
        </LineGroup>
      </section>
    </div>
  )
}

export function AssetsPage() {
  const { user } = useAuth()
  const [assetParams, setAssetParams] = useSearchParams()
  const showRecords = assetParams.get('view') === 'records'
  const categoryFilter = showRecords ? categoryOptions.find(item => item === assetParams.get('category')) : undefined
  const { formatAmount, hidden } = useBalancePrivacy()
  const { snapshot } = useMarketRates()
  const [stockPrices, setStockPrices] = useState<StockPrices>({})
  // Sıralama cache anahtarındadır; ortak tablo prefix'i tüm hesap listelerini
  // işlem sonrası yeniler (CardsPage card_type, bu sayfa created_at kullanır).
  const accountsQuery = useCrudRows('cards', 'created_at', false)
  const accounts: FinanceCard[] = accountsQuery.data ?? EMPTY_ACCOUNTS
  const invalidateSnapshot = useInvalidateFinanceSnapshot()
  const [trade, setTrade] = useState<AssetTradeDraft | null>(null)
  const [tradeAccountId, setTradeAccountId] = useState('')
  const [tradeAmount, setTradeAmount] = useState('')
  const [tradeQuantity, setTradeQuantity] = useState('')
  const [tradeNote, setTradeNote] = useState('')
  const [tradeError, setTradeError] = useState('')
  const [tradeSaving, setTradeSaving] = useState(false)
  useOperationResolution(['trade_asset_with_account'], trade?.asset.id, () => setTrade(null))
  const fieldContext = useMemo<FieldCtx>(() => ({ snapshot, stockPrices }), [snapshot, stockPrices])
  const bankAccounts = useMemo(
    () => accounts.filter((account) => account.card_type === 'banka_karti'),
    [accounts],
  )

  // Hesap yükleme hatası SAYFA seviyesinde görünür (denetim 2026-08-12 §5):
  // hero "Toplam varlık" banka bakiyeleri olmadan sessizce küçük çıkmasın.
  const accountsError = accountsQuery.error ? accountsQuery.error.message || 'Banka hesapları yüklenemedi.' : ''

  function openTrade(asset: Asset, direction: AssetTradeDirection) {
    setTrade({ asset, direction })
    setTradeAccountId(bankAccounts[0]?.id ?? '')
    setTradeAmount(direction === 'sell' && greaterThanTL(asset.estimated_value_try, 0) ? String(asset.estimated_value_try) : '')
    setTradeQuantity(direction === 'sell' && assetTradeRequiresQuantity(asset) && asset.amount > 0 ? String(asset.amount) : '')
    setTradeNote('')
    setTradeError('')
    // İşlem öncesi bakiyeler taze olsun: staleTime beklemeden yeniden çek.
    void accountsQuery.refetch()
  }

  function closeTrade() {
    if (tradeSaving) return
    setTrade(null)
    setTradeError('')
  }

  async function handleTradeSubmit(
    event: FormEvent<HTMLFormElement>,
    setPageError: (message: string) => void,
  ) {
    event.preventDefault()
    if (!trade) return

    const selectedAccount = bankAccounts.find((account) => account.id === tradeAccountId)
    const amount = parseNumber(tradeAmount)
    const quantity = tradeQuantity.trim() ? parseNativeNumber(tradeQuantity) : null

    if (!selectedAccount) {
      setTradeError(trade.direction === 'buy' ? 'Kaynak hesap seçmelisin.' : 'Tahsilat hesabı seçmelisin.')
      return
    }
    if (!greaterThanTL(amount, 0)) {
      setTradeError('İşlem tutarı 0’dan büyük olmalı.')
      return
    }
    if (trade.direction === 'buy' && greaterThanTL(amount, selectedAccount.current_balance)) {
      setTradeError('Kaynak hesap bakiyesi yetersiz.')
      return
    }
    if (assetTradeRequiresQuantity(trade.asset) && (!quantity || quantity <= 0)) {
      setTradeError('Hisse, fon ve döviz işlemlerinde miktar girilmeli.')
      return
    }
    // Miktarsız (TRY nakit / yalnız-değerleme) satışta tutar = değerdir, üst
    // sınır kayıtlı değer. Miktar taşıyan satışta sınır MİKTARDIR (aşağıda);
    // nakit bedel kayıtlı değeri aşabilir (gerçekleşen kâr — BM-7 C-1).
    if (trade.direction === 'sell' && quantity === null && greaterThanTL(amount, trade.asset.estimated_value_try)) {
      setTradeError('Satış tutarı varlığın kayıtlı değerinden büyük olamaz.')
      return
    }
    if (trade.direction === 'sell' && quantity !== null && quantity > trade.asset.amount) {
      setTradeError('Satış miktarı mevcut miktardan büyük olamaz.')
      return
    }

    setTradeSaving(true)
    setTradeError('')
    const result = await submitAssetTrade({
      userId: user?.id ?? '',
      assetId: trade.asset.id,
      accountId: selectedAccount.id,
      direction: trade.direction,
      amount,
      quantity,
      note: tradeNote.trim() || null,
    })

    if (result.error) {
      setTradeError(result.error.message ?? 'Varlık işlemi tamamlanamadı.')
      setTradeSaving(false)
      return
    }

    setTrade(null)
    setTradeSaving(false)
    try {
      await invalidateSnapshot()
    } catch (reloadError) {
      setPageError(reloadError instanceof Error ? reloadError.message : 'İşlem tamamlandı ama liste yenilenemedi.')
    }
  }

  return (
    <CrudPage
        table="assets"
        showList={showRecords}
        listFilter={categoryFilter ? row => row.category === categoryFilter : undefined}
        showToolbar={showRecords}
        pageTitle="Varlıklar"
        pageLabel="Servet merkezi"
        pageDescription="Nakit, yatırım ve fiziksel varlıklarının güncel değerini tek portföy görünümünde yönet."
        addLabel="Varlık ekle"
        fields={fields}
        fieldContext={fieldContext}
        validateForm={validateAssetForm}
        afterSave={async row => {
          await invalidateSnapshot()
          if (categoryFilter && categoryFilter !== row.category) {
            const next = new URLSearchParams(assetParams)
            next.set('category', row.category)
            setAssetParams(next, { replace: true })
          }
        }}
        deleteDescription={row => row.category === 'Hisse' ? stockDeleteNotice : undefined}
        afterDelete={invalidateSnapshot}
        emptyTitle={categoryFilter ? `${categoryFilter} türünde kayıt yok` : 'Henüz varlık yok'}
        emptyDescription="Nakit, fon, hisse veya diğer varlıklarını buradan ekleyebilirsin. Altın işlemleri ayrı Altın sekmesinde tutulur."
        renderBeforeList={({ loading, rows, visibleRows, reload, setError }) => (
          <div className="space-y-3">
            <AssetTradeModal
              trade={trade}
              accounts={bankAccounts}
              accountId={tradeAccountId}
              amount={tradeAmount}
              quantity={tradeQuantity}
              note={tradeNote}
              error={tradeError || accountsError}
              saving={tradeSaving}
              onClose={closeTrade}
              onAccountChange={setTradeAccountId}
              onAmountChange={setTradeAmount}
              onQuantityChange={setTradeQuantity}
              onNoteChange={setTradeNote}
              onSubmit={(event) => void handleTradeSubmit(event, setError)}
            />
            <StockPriceSync rows={rows as Asset[]} onPrices={setStockPrices} />
            <div className="flex flex-wrap items-center justify-between gap-3">
            <div role="group" aria-label="Varlık görünümü" className="grid w-fit max-w-full grid-cols-2 gap-1 rounded-xl border border-line bg-track p-1">
              {[
                { label: 'Dağılım', records: false },
                { label: 'Varlık kayıtları', records: true },
              ].map(({ label, records }) => (
                <Button key={label} type="button" variant="ghost" aria-pressed={showRecords === records}
                  className="px-3 aria-pressed:border-line aria-pressed:bg-raised aria-pressed:text-primary"
                  onClick={() => {
                    const next = new URLSearchParams(assetParams)
                    next.delete('category')
                    if (records) next.set('view', 'records')
                    else next.delete('view')
                    setAssetParams(next)
                  }}>{label}</Button>
              ))}
            </div>
            {!showRecords ? <Button asChild variant="outline"><Link to="/varliklar?view=records&new=1"><Plus aria-hidden="true" />Varlık ekle</Link></Button> : null}
            </div>
            {showRecords && <label className="flex flex-wrap items-center gap-3 text-sm font-semibold">
              Varlık türü
              <select className="min-h-11 rounded-lg border border-line-strong bg-raised px-3" value={categoryFilter ?? ''} onChange={event => {
                const next = new URLSearchParams(assetParams)
                if (event.target.value) next.set('category', event.target.value)
                else next.delete('category')
                setAssetParams(next)
              }}>
                <option value="">Tüm türler</option>
                {categoryOptions.filter(item => item === categoryFilter || rows.some(row => row.category === item)).map(item => <option key={item}>{item}</option>)}
              </select>
            </label>}
            {!showRecords && accountsError ? (
              <QueryError title="Banka hesapları yüklenemedi" message={accountsError} onRetry={() => void accountsQuery.refetch()} />
            ) : null}
            {!showRecords && !loading ? (
              <AssetsOverview
                rows={rows as Asset[]}
                snapshot={snapshot}
                stockPrices={stockPrices}
                bankCash={sumTL(bankAccounts.map((account) => account.current_balance))}
                bankBalanceKnown={accountsQuery.isSuccess}
              />
            ) : null}
            <RatesBanner onSynced={reload} note={(rows as Asset[]).some((row) => row.category === 'Hisse' && row.symbol) ? 'BIST fiyatları yaklaşık 15 dakika gecikmelidir.' : undefined} />
            {showRecords && !loading && (
              <AssetBulkDelete
                assets={visibleRows}
                onDeleted={async () => { await Promise.all([reload(), invalidateSnapshot()]) }}
                setPageError={setError}
              />
            )}
          </div>
        )}
        getInitialValues={(row?: Asset) => ({
          name: row?.name ?? '',
          usage_label: row?.usage_label ?? '',
          category: row?.category ?? (categoryFilter && categoryFilter !== 'Altın' ? categoryFilter : 'Nakit'),
          amount: row?.amount ?? 0,
          unit: row?.unit === 'TRY' ? 'gram' : (row?.unit ?? 'gram'),
          currency: row?.currency ?? 'TRY',
          symbol: row?.symbol ?? '',
          unit_cost: row?.unit_cost ?? 0,
          valuation: row ? (row.auto_valued ? 'auto' : 'manual') : 'auto',
          estimated_value_try: row?.estimated_value_try ?? 0,
          note: row?.note ?? '',
        })}
        mapForm={(formData, userId, _editing, context) => {
          const ctx = context as FieldCtx | null
          const category = formData.get('category') as Asset['category']
          const isGold = category === 'Altın'
          const isStock = category === 'Hisse'
          const currency = category === 'Nakit' ? (formData.get('currency') as Asset['currency']) : null
          const foreignCash = category === 'Nakit' && currency !== null && currency !== 'TRY'
          const symbol = isStock ? normalizeTicker(formData.get('symbol') as string) : null
          const unitCost = isStock ? parseNativeNumber(formData.get('unit_cost')) : null
          const supportsAuto = isGold || foreignCash || (isStock && Boolean(symbol))
          const autoValued = supportsAuto && formData.get('valuation') === 'auto'
          const amount = isGold || foreignCash || isStock ? parseNativeNumber(formData.get('amount')) : 1
          const unit: Asset['unit'] = isGold ? (formData.get('unit') as Asset['unit']) : 'TRY'

          const manualValue = parseNativeNumber(formData.get('estimated_value_try'))
          const autoValue = autoValued
            ? isStock
              ? valueStock({ category, symbol, amount }, ctx?.stockPrices)
              : valueAsset({ category, unit, currency, amount }, ctx?.snapshot)
            : null
          // New stock with no live price yet → seed with cost basis; the sync corrects it.
          const stockSeed = isStock && unitCost ? roundTL(unitCost * amount) : null

          return {
            user_id: userId,
            usage_label: (formData.get('usage_label') || null) as Asset['usage_label'],
            name: String(formData.get('name') ?? ''),
            category,
            amount,
            unit,
            currency: category === 'Nakit' ? (currency ?? 'TRY') : null,
            symbol,
            unit_cost: unitCost,
            estimated_value_try: autoValue ?? (autoValued ? stockSeed ?? manualValue : manualValue),
            auto_valued: autoValued,
            note: String(formData.get('note') ?? '') || null,
          }
        }}
        renderTitle={(row) => row.name}
        renderSubtitle={(row) => {
          if (isGoldLedgerAsset(row)) return `${row.category} · defter`
          return row.category === 'Hisse' && row.symbol ? `${row.category} · ${row.symbol}` : row.category
        }}
        renderDetails={(row) => [`Değer: ${formatAmount(effectiveAssetValue(row, snapshot, stockPrices))}`]}
        renderRowActions={(row) => {
          const asset = row as Asset
          if (!canTradeAsset(asset)) return null
          return (
            <>
              <Button type="button" variant="secondary" size="sm" onClick={() => openTrade(asset, 'buy')}>
                <Plus />
                Al
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => openTrade(asset, 'sell')}
                disabled={!greaterThanTL(asset.estimated_value_try, 0)}
              >
                <Minus />
                Sat
              </Button>
            </>
          )
        }}
        canEditRow={(row) => row.category !== 'Altın'}
        canDeleteRow={(row) => !isGoldLedgerAsset(row)}
        renderCard={(row, { menu, rowActions }) => {
          const asset = row as Asset
          // Canlı kur gelmediğinde sessizce saklı değere düşülüyordu; kaynak
          // artık rozetle görünür (Faz D3).
          const { value, source } = effectiveAssetValueWithSource(asset, snapshot, stockPrices)
          const valueConfidence = valuationConfidence(source, asset.valued_at)
          const meta = categoryMeta[asset.category]
          const Icon = meta.icon
          const pl = asset.category === 'Hisse' ? stockProfit(value, asset) : null

          return (
            <article className="rounded-2xl border border-line-strong bg-raised p-4 min-[390px]:p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="grid size-10 shrink-0 place-items-center rounded-xl" style={{ backgroundColor: `color-mix(in srgb, ${meta.color} 15%, transparent)`, color: meta.color }}>
                    <Icon className="size-5" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="break-words text-base font-bold text-ink">{asset.name}</h2>
                    <p className="mt-0.5 text-xs text-ink-muted">
                      {isGoldLedgerAsset(asset) ? `${asset.category} · defter` : asset.category === 'Hisse' && asset.symbol ? `${asset.category} · ${asset.symbol}` : asset.category}
                    </p>
                  </div>
                </div>
                {menu}
              </div>



              <div className="mt-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">Değer</p>
                  <div className="mt-0.5 flex flex-wrap items-center gap-2">
                    <p className="font-mono text-lg font-black tabular-nums text-ink">{formatAmount(value)}</p>
                    <ConfidenceBadge confidence={valueConfidence} />
                  </div>
                </div>
                {(asset.category === 'Altın' || asset.category === 'Hisse') && asset.amount > 0 ? (
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                      {asset.category === 'Altın' ? 'Miktar' : 'Adet'}
                    </p>
                    <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-ink">
                      {hidden ? '••••' : formatNumber(asset.amount)} {asset.category === 'Altın' ? (asset.unit === 'adet' ? 'çeyrek' : asset.unit) : 'adet'}
                    </p>
                  </div>
                ) : null}
                {asset.category === 'Nakit' && asset.currency && asset.currency !== 'TRY' ? (
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">Tutar</p>
                    <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-ink">{hidden ? '••••' : formatNumber(asset.amount)} {asset.currency}</p>
                  </div>
                ) : null}
              </div>

              {asset.auto_valued ? (
                <p className="mt-2.5 text-[11px] font-semibold text-ink-muted">Canlı fiyatla otomatik</p>
              ) : null}

              {pl ? <ProfitBadge profit={pl.profit} profitPct={pl.profitPct} /> : null}

              {!asset.auto_valued && !isGoldLedgerAsset(asset) ? (
                <AssetValueHistoryPanel asset={asset} formatAmount={formatAmount} onChanged={invalidateSnapshot} />
              ) : null}
              <AssetUsageLabel key={asset.id} asset={asset} />
              {rowActions}
            </article>
          )
        }}
        groupBy={(row) => row.category}
        flattenGroupsBelow={6}
      />
  )
}
