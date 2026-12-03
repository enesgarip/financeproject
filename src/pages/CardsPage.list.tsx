import { AlertTriangle, Banknote, Check, CheckCircle2, ChevronRight, Copy, Heart, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router'
import { useCallback, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useAuth } from '../auth/useAuth'
import { maskAmountsInText } from '../hooks/useBalancePrivacy'
import { BankLogo } from '../components/finance/BankLogo'
import { AccountLedgerPanel } from '../components/finance/AccountLedgerPanel'
import { CardAliasPanel } from '../components/finance/CardAliasPanel'
import { CardStatementProjectionPanel } from '../components/finance/CardStatementProjectionPanel'
import { CardLedgerPanel } from '../components/finance/CardLedgerPanel'
import { MiniStat } from '../components/finance/FinanceUI'
import { fetchAllCardAliases } from '../data/repositories/cardAliasesRepo'
import { fetchExpensePaceRows } from '../data/repositories/cardsRepo'
import { fetchAccountLedgerEvents } from '../data/repositories/financePanelsRepo'
import type { AccountReconciliation, Card, CardInstallment, CardStatementArchive, CardStatementPayment } from '../types/database'
import { buildStatementPaidMap, openStatementsWithRemaining } from '../utils/cardStatementPayments'
import type { CardPanel } from './CardsPage.hooks'
import { addDays, dateInputValue, daysUntil, startOfDay } from '../utils/date'
import { freshnessConfidence } from '../utils/dataConfidence'
import { STALE_AFTER_DAYS } from '../utils/reconciliation'
import { formatDate } from '../utils/date'
import { cardPayableDebt } from '../utils/financeSummary'
import { estimateStatementTotal } from '../utils/statementEstimate'
import { buildStatementPace } from '../utils/statementPace'
import { quickCardConsistencyScore } from '../utils/cardConsistency'
import { buildAccountLedgerBalanceRows } from '../utils/accountLedger'
import { diffTL, greaterThanTL, sumTL, toTL } from '../utils/money'
import {
  formatIban,
  formatMonthlyDay,
  formatShortDate,
  getCreditCardDueDate,
  getCreditCardStatus,
  limitGroupStats,
  visibleOpenStatementAmount,
} from './CardsPage.helpers'
import { CardDatum } from './CardsPage.overview'
import { LineGroup } from '../components/serit'
import { formatCurrency } from '../utils/formatCurrency'
import { Button } from '../components/ui/button'
import { DeferredDetails } from '../components/ui/deferred-details'
import { QueryError } from '../components/ui/query-error'

function AccountRecentTransactions({
  card,
  formatAmount,
}: {
  card: Card
  formatAmount: (value: number | null | undefined) => string
}) {
  const { user } = useAuth()
  // Eski useEffect sürümü her mount'ta tüm hesap geçmişini çekip 3'e kesiyordu;
  // limit DB'de, sonuç TanStack cache'inde (remount bedava).
  const query = useQuery({
    queryKey: ['account-ledger-recent', user?.id, card.id, card.updated_at, card.current_balance],
    enabled: Boolean(user),
    queryFn: async () => {
      const result = await fetchAccountLedgerEvents(card.id, 3)
      if (!result.ok) throw new Error(result.error.message ?? 'Son hareketler yüklenemedi.')
      return result.data
    },
  })

  if (query.isError) return <QueryError title="Son hareketler yüklenemedi" message={query.error.message} onRetry={() => void query.refetch()} />
  if (query.isPending) return <p role="status" className="mt-3 text-xs text-ink-muted">Son hareketler yükleniyor…</p>
  const events = query.data

  if (!events || events.length === 0) return null

  const rows = buildAccountLedgerBalanceRows(events, card.current_balance)

  return (
    <section className="mt-4 border-t border-line pt-3">
      <div className="flex items-center justify-between gap-3">
        <p className="finance-label">Son 3 hareket</p>
        <span className="text-[11px] font-semibold text-ink-muted">{rows.length} kayıt</span>
      </div>
      <div className="mt-2.5 divide-y divide-line">
        {rows.map(({ event, balanceAfter }) => {
          const amount = toTL(event.amount_kurus)
          const isInflow = amount >= 0
          return (
            <div key={event.id} className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 py-3 text-xs first:pt-1">
              <span className="flex min-w-0 flex-wrap items-center gap-2">
                <span className={isInflow ? 'size-2 shrink-0 rounded-full bg-success' : 'size-2 shrink-0 rounded-full bg-destructive'} />
                <span className={isInflow ? 'font-black text-success' : 'font-black text-destructive'}>
                  {isInflow ? 'Giriş' : 'Çıkış'}
                </span>
                <span className="text-ink-muted">{formatDate(event.occurred_at.slice(0, 10))}</span>
              </span>
              <span className="serit-num text-right">
                <span className={isInflow ? 'font-black text-success' : 'font-black text-destructive'}>
                  {amount > 0 ? '+' : ''}{formatAmount(amount)}
                </span>
              </span>
              <span className="col-span-2 text-ink-muted">Sonrası <span className="serit-num">{formatAmount(balanceAfter)}</span></span>
            </div>
          )
        })}
      </div>
    </section>
  )
}

// Dönem temposu verisi: son 70 gün (iki tam dönemi fazlasıyla kapsar) tüm
// kartların hafif harcama satırları TEK sorguda. Satırlar aynı anahtarı
// paylaştığı için TanStack liste başına bir isteğe tekilleştirir
// (card-aliases deseni); banka hesabı satırlarında sorgu hiç açılmaz.
function useStatementPaceRows(enabled: boolean) {
  const { user } = useAuth()
  const sinceIso = dateInputValue(addDays(startOfDay(new Date()), -70))
  const { data } = useQuery({
    queryKey: ['card-expense-pace', user?.id, sinceIso],
    enabled: Boolean(user) && enabled,
    queryFn: async () => {
      const result = await fetchExpensePaceRows(sinceIso)
      return result.ok ? result.data : []
    },
  })
  return data
}

function CardMaskedNumber({ cardId, hidden }: { cardId: string; hidden: boolean }) {
  const { user } = useAuth()
  // Tüm satırlar aynı anahtarı paylaşır → TanStack istekleri tekilleştirir:
  // kart başına bir sorgu yerine liste başına tek toplu sorgu.
  const { data: aliases } = useQuery({
    queryKey: ['card-aliases', user?.id],
    enabled: Boolean(user),
    queryFn: async () => {
      const result = await fetchAllCardAliases()
      return result.ok ? result.data : []
    },
  })
  const digits = aliases?.find((alias) => alias.card_id === cardId)?.last_four_digits ?? null

  return (
    <p className="mt-3 font-mono text-sm font-black text-ink-muted">
      {hidden ? '**** ****' : digits ? `**** ${digits}` : '**** ----'}
    </p>
  )
}

export function CreditAccountListCard({
  row,
  rows,
  statements,
  statementPayments = [],
  installments,
  reconciliations = [],
  menu,
  rowActions,
  ledgerOpen = false,
  detailsOpen = false,
  balancesHidden = false,
  formatAmount = formatCurrency,
  onPayDebt,
  onPayStatement,
  onToggleFavorite,
  onChanged,
  onOpenPanel,
  installmentsKnown = true,
  statementsKnown = true,
}: {
  row: Card
  rows: Card[]
  statements: CardStatementArchive[]
  statementPayments?: CardStatementPayment[]
  installments: CardInstallment[]
  reconciliations?: AccountReconciliation[]
  menu: React.ReactNode
  rowActions: React.ReactNode
  ledgerOpen?: boolean
  detailsOpen?: boolean
  balancesHidden?: boolean
  formatAmount?: (value: number | null | undefined) => string
  onPayDebt: (card: Card) => void
  onPayStatement?: (statement: CardStatementArchive, card: Card) => void
  onToggleFavorite: (card: Card) => void
  onChanged?: () => void | Promise<void>
  onOpenPanel?: (panel: CardPanel) => void
  installmentsKnown?: boolean
  statementsKnown?: boolean
}) {
  const [ibanCopied, setIbanCopied] = useState(false)

  const paceRows = useStatementPaceRows(row.card_type === 'kredi_karti')
  // Gün anahtarı memo'yu gün dönüşünde tazeler; tarih memo içinde o güne sabit.
  const todayValue = dateInputValue(new Date())
  const pace = useMemo(
    () =>
      row.card_type === 'kredi_karti'
        ? buildStatementPace(row, paceRows ?? [], new Date(`${todayValue}T12:00:00`))
        : null,
    [row, paceRows, todayValue],
  )
  // Kesime ≤5 gün kala "kapanırsa ekstre ~₺X" — sürpriz ekstre kalmasın.
  const statementEstimate = useMemo(
    () =>
      row.card_type === 'kredi_karti'
        ? estimateStatementTotal(row, installments, new Date(`${todayValue}T12:00:00`))
        : null,
    [row, installments, todayValue],
  )

  const handleCopyIban = useCallback(async () => {
    if (!row.iban) return
    try {
      await navigator.clipboard.writeText(row.iban)
      setIbanCopied(true)
      window.setTimeout(() => setIbanCopied(false), 1600)
    } catch {
      setIbanCopied(false)
    }
  }, [row.iban])

  if (row.card_type === 'banka_karti') {
    return (
      <article
        className="relative min-w-0 rounded-3xl border border-line-strong bg-raised"
      >
        <div className="rounded-t-3xl bg-primary/5 p-5 sm:p-6">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 border-b border-line pb-4">
          <div className="flex min-w-0 items-center gap-3.5">
            {row.account_kind === 'cash' ? (
              <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                <Banknote size={20} aria-hidden="true" />
              </span>
            ) : (
              <BankLogo bankName={row.bank_name} size="sm" />
            )}
            <div className="min-w-0">
              <h2 className="break-words font-display text-base font-bold tracking-tight text-ink">{row.card_name}</h2>
              <p className="mt-1 break-words text-xs text-ink-muted">{row.account_kind === 'cash' ? 'Fiziksel nakit cüzdanı' : `${row.bank_name} · banka hesabı`}</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => onToggleFavorite(row)}
              aria-label={row.is_favorite ? `${row.card_name} favorilerden çıkar` : `${row.card_name} favorilere ekle`}
              aria-pressed={row.is_favorite}
              className="grid size-11 place-items-center rounded-lg text-ink-muted transition hover:bg-primary/8 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Heart size={18} fill={row.is_favorite ? 'currentColor' : 'none'} className={row.is_favorite ? 'text-primary' : ''} />
            </button>
            <div className="entity-card-menu">{menu}</div>
          </div>
        </div>

        <div className="pb-4 pt-5">
          <p className="serit-eyebrow">Güncel bakiye</p>
          <p className={`serit-num mt-2 break-words text-[clamp(1.5rem,7vw,2.75rem)] font-semibold leading-tight ${row.current_balance < 0 ? 'text-destructive' : 'text-ink'}`}>
            {formatAmount(row.current_balance)}
          </p>
        </div>

        <div>{rowActions}</div>
        </div>
        <div className="p-5 sm:p-6">
        {detailsOpen ? <Link to={`/analiz?spendingMonth=${todayValue.slice(0, 7)}&spendingCard=${encodeURIComponent(row.id)}#kategori-analizi`} className="mb-4 flex min-h-11 items-center justify-between gap-3 rounded-2xl bg-page px-4 py-3 text-sm font-semibold text-primary">Bu ayın kategori harcamalarını gör<ChevronRight size={16} className="shrink-0" aria-hidden="true" /></Link> : null}
        {ledgerOpen ? <AccountLedgerPanel card={row} onChanged={onChanged} formatAmount={formatAmount} maskText={(text) => maskAmountsInText(text, balancesHidden)} /> : null}
        <DeferredDetails className="group border-t border-line pt-1" summaryClassName="flex min-h-11 cursor-pointer list-none items-center justify-between text-sm font-semibold text-ink-muted marker:hidden hover:text-ink [&::-webkit-details-marker]:hidden" summary={<>
            {ledgerOpen ? 'Hesap bilgileri' : 'Hesap bilgileri ve son hareketler'}
            <span aria-hidden="true" className="text-xs transition-transform group-open:rotate-180">⌄</span>
          </>}>
          <LineGroup>
            {row.note ? <div className="py-3 text-sm"><p className="text-xs text-ink-muted">Not</p><p className="mt-1 whitespace-pre-wrap break-words text-ink">{row.note}</p></div> : null}
          </LineGroup>

          {row.iban ? (
            <div className="border-b border-line py-3">
            <p className="serit-eyebrow">IBAN</p>
            <button
              type="button"
              onClick={handleCopyIban}
              aria-label={ibanCopied ? 'IBAN kopyalandı' : 'IBAN kopyala'}
              className="mt-1.5 flex min-h-11 w-full min-w-0 items-center justify-between gap-3 rounded-md text-left font-mono text-xs font-semibold tabular-nums text-ink transition hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="min-w-0 break-words">{balancesHidden ? '••••' : formatIban(row.iban)}</span>
              {ibanCopied ? <Check size={14} className="shrink-0 text-success" /> : <Copy size={14} className="shrink-0 text-ink-muted" />}
            </button>
            </div>
          ) : null}

          {!ledgerOpen ? <AccountRecentTransactions card={row} formatAmount={formatAmount} /> : null}
        </DeferredDetails>
        </div>
      </article>
    )
  }

  const stats = limitGroupStats(row, rows)
  const usageRate = stats.sharedLimit > 0 ? (stats.totalDebt / stats.sharedLimit * 100).toLocaleString('tr-TR', { maximumFractionDigits: 1 }) : null
  const lastReconciledAt = reconciliations
    .filter((item) => item.card_id === row.id)
    .map((item) => item.reconciled_at)
    .sort()
    .at(-1)
  const debtConfidence = freshnessConfidence(
    lastReconciledAt ? -(daysUntil(lastReconciledAt.slice(0, 10)) ?? 0) : null,
    STALE_AFTER_DAYS,
    'Bu kartın borcu',
  )
  const status = getCreditCardStatus(row, stats.usageRate, statements)
  const paidMap = buildStatementPaidMap(statementPayments)
  const dueDate = getCreditCardDueDate(row, statements, new Date(), paidMap)
  const displayedOpenStatementAmount = visibleOpenStatementAmount(row, statements, paidMap)
  const scheduledInstallmentTotal = sumTL(installments
    .filter((installment) => installment.card_id === row.id && installment.status === 'scheduled')
    .map((installment) => installment.amount))
  const payableDebt = cardPayableDebt(row)
  const openStatements = openStatementsWithRemaining(statements.filter((statement) => statement.card_id === row.id), paidMap)
  const cardInstallments = installments
    .filter((installment) => installment.card_id === row.id && installment.status !== 'paid')
    .sort((left, right) => left.due_month.localeCompare(right.due_month))
  const consistency = quickCardConsistencyScore(row, installments, rows)

  return (
    <article
      className="relative min-w-0 overflow-visible rounded-3xl border border-line-strong bg-raised"
    >
      <div className="rounded-t-3xl border-b border-line bg-raised p-5 text-ink sm:p-6">
        <div className="relative flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="break-words text-xs font-bold uppercase text-ink-muted">{row.bank_name}</p>
            <h2 className="mt-1 break-words text-lg font-black leading-tight">{row.card_name}</h2>
            {row.holder_name ? <p className="mt-1 break-words text-xs font-semibold text-ink-muted">{row.holder_name}</p> : null}
            <CardMaskedNumber cardId={row.id} hidden={balancesHidden} />
          </div>
          <div className="flex shrink-0 items-start gap-2">
            <BankLogo bankName={row.bank_name} size="sm" />
            <button
              type="button"
              onClick={() => onToggleFavorite(row)}
              aria-label={row.is_favorite ? `${row.card_name} favorilerden çıkar` : `${row.card_name} favorilere ekle`}
              aria-pressed={row.is_favorite}
              className="interaction-press grid size-11 place-items-center rounded-xl border border-line-strong text-primary hover:bg-primary/8 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Heart size={18} fill={row.is_favorite ? 'currentColor' : 'none'} />
            </button>
            <div>
              {menu}
            </div>
          </div>
        </div>

      </div>

      <div className="p-5 sm:p-6">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      <section aria-label="Ekstre ve ödeme" className="min-w-0 rounded-2xl bg-primary/5 p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-2">
        <span className={`inline-flex min-h-6 items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-black ring-1 ${status.className}`}>
          {status.label === 'Normal' ? <CheckCircle2 size={13} /> : <AlertTriangle size={13} />}
          {status.label}
        </span>
      </div>

      <div className="mt-3 text-sm">
        <p className="serit-eyebrow">Açık ekstre</p>
        <p className="serit-num mt-2 break-words text-[clamp(1.5rem,7vw,2.75rem)] font-semibold leading-tight">{statementsKnown ? formatAmount(displayedOpenStatementAmount) : 'Doğrulanamadı'}</p>
        {statementsKnown && displayedOpenStatementAmount > 0 ? <p className="mt-2 text-[13px] text-ink-muted">Son ödeme {formatShortDate(dueDate)}</p> : null}
      </div>
      <div className="mt-3 grid gap-2">
        {!statementsKnown ? <p className="text-xs text-warning">Ödeme için ekstre dökümünün yüklenmesi gerekiyor.</p> : openStatements.length > 0 ? (
          <button type="button" onClick={() => {
            if (openStatements.length === 1 && onPayStatement) onPayStatement(openStatements[0], row)
            else onOpenPanel?.('ekstreler')
          }} className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-3 text-xs font-semibold text-primary-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
            <Banknote size={18} strokeWidth={1.8} aria-hidden="true" />Ekstre ödemesi kaydet
          </button>
        ) : (
        <Button
          type="button"
          size="lg"
          onClick={() => onPayDebt(row)}
          disabled={payableDebt <= 0 || openStatements.length > 0}
          title={
            openStatements.length > 0
              ? 'Açık ekstre için önce ekstre ödemesi kaydet.'
              : payableDebt <= 0
                ? 'Ödenebilir kesinleşmiş borç yok'
                : undefined
          }
          className="finance-touch-target px-3 text-xs"
        >
          <Banknote />
          Borç ödemesi kaydet
        </Button>
        )}
      </div>
      </section>
      <section className="min-w-0 rounded-2xl bg-page p-4 sm:p-5" aria-label="Kart yükü ve limit">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
          <span>Toplam kart yükü</span>
          <strong className="serit-num break-words text-base text-ink">{formatAmount(row.debt_amount)}</strong>
        </div>
        <p className="mt-1 text-xs leading-relaxed text-ink-muted">Ekstre, dönem içi, provizyon ve gelecek taksitler dahil. Tamamı bugün ödenebilir tutar değildir.</p>
        {debtConfidence.level !== 'exact' ? <p className="mt-2 text-xs text-ink-muted" title={debtConfidence.reason}>{lastReconciledAt ? `Son karşılaştırma: ${debtConfidence.label}` : 'Bankayla karşılaştırılmadı'}</p> : null}
        <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
          <div className="min-w-0"><dt className="text-xs text-ink-muted">{stats.isShared ? 'Ortak limit' : 'Kart limiti'}</dt><dd className="serit-num mt-1 break-words font-semibold">{formatAmount(stats.sharedLimit)}</dd></div>
          <div className="min-w-0"><dt className="text-xs text-ink-muted">Kullanılabilir limit</dt><dd className="serit-num mt-1 break-words font-semibold">{formatAmount(stats.availableLimit)}</dd></div>
        </dl>
        <p className="mt-2 text-xs text-ink-muted">{stats.isShared ? 'Grubun kullanım oranı' : 'Kullanım oranı'}: {stats.sharedLimit > 0 ? balancesHidden ? '••••' : `%${usageRate}` : '—'}</p>
        {stats.isShared ? <p className="mt-1 text-xs text-ink-muted">Limit ve kalan tutar bu kartla aynı gruptaki tüm kartlar için ortaktır.</p> : null}
        {stats.sharedLimit > 0 && greaterThanTL(stats.totalDebt, stats.sharedLimit) ? <p className="mt-2 text-xs text-warning">Limit aşımı: {formatAmount(diffTL(stats.totalDebt, stats.sharedLimit))}</p> : null}
        {!balancesHidden && stats.sharedLimit > 0 ? <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-track" aria-hidden="true"><div className="h-full bg-primary" style={{ width: `${stats.usageRate}%` }} /></div> : null}
      </section>
      </div>
      {detailsOpen ? <Link to={`/analiz?spendingMonth=${todayValue.slice(0, 7)}&spendingCard=${encodeURIComponent(row.id)}#kategori-analizi`} className="mt-4 flex min-h-11 items-center justify-between gap-3 rounded-2xl border border-line-strong px-4 py-3 text-sm font-semibold text-primary hover:bg-primary/5">Bu ayın kategori harcamalarını gör<ChevronRight size={16} className="shrink-0" aria-hidden="true" /></Link> : null}
      <details className="group mt-3 border-t border-line pt-1">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-sm font-semibold text-ink-muted marker:hidden hover:text-ink [&::-webkit-details-marker]:hidden">
          Dönem, limit ve taksit ayrıntıları
          <span aria-hidden="true" className="text-xs transition-transform group-open:rotate-180">⌄</span>
        </summary>
      <LineGroup>
        <CardDatum label="Kalan kart limiti" value={formatAmount(stats.availableLimit)} tone="good" />
        <CardDatum label="Dönem içi" value={formatAmount(row.current_period_spending)} />
        <CardDatum label="Bekleyen provizyon" value={formatAmount(row.provision_amount ?? 0)} />
        {statementEstimate ? (
          <CardDatum
            label={statementEstimate.daysToCut === 0 ? 'Kesim tahmini (bugün)' : `Kesim tahmini (${statementEstimate.daysToCut} gün)`}
            value={`~${formatAmount(statementEstimate.amount)}`}
          />
        ) : null}
        <CardDatum label="Gelecek taksit" value={installmentsKnown ? formatAmount(scheduledInstallmentTotal) : 'Doğrulanamadı'} />
      </LineGroup>

      {/* Nötr bilgi, sinyal rengi yok: yüksek tempo her zaman kötü değildir. */}
      {pace ? (
        <p className="mt-2 text-[11px] font-semibold text-ink-muted">
          Dönem temposu: {formatAmount(pace.current)} · geçen dönem aynı gün {formatAmount(pace.previous)}
          {pace.deltaPct !== null && pace.deltaPct !== 0
            ? ` (%${Math.abs(pace.deltaPct)} ${pace.deltaPct > 0 ? 'üzerinde' : 'altında'})`
            : ''}
        </p>
      ) : null}
      </details>

      {detailsOpen ? <>
        <DeferredDetails className="mt-4 border-t border-line" summaryClassName="min-h-11 cursor-pointer py-3 text-sm font-semibold text-ink-muted" summary="Plan ve tahmin">
          <CardStatementProjectionPanel card={row} installments={cardInstallments} formatAmount={formatAmount} />
        </DeferredDetails>
        <DeferredDetails className="border-t border-line" summaryClassName="min-h-11 cursor-pointer py-3 text-sm font-semibold text-ink-muted" summary="Kart ayarları">
          <div className="mt-4 grid grid-cols-2 gap-2 min-[620px]:grid-cols-3">
            <MiniStat label="Ekstre günü" value={formatMonthlyDay(row.statement_day)} />
            <MiniStat label="Limit tipi" value={stats.isShared ? 'Ortak limit' : 'Tekil limit'} tone={stats.isShared ? 'info' : 'neutral'} />
            <MiniStat label="İç veri sağlığı" value={`%${consistency.score}`} tone={consistency.score >= 100 ? 'good' : consistency.score >= 75 ? 'warning' : 'danger'} />
          </div>
          <div className="mt-3 rounded-lg bg-raised p-3 ring-1 ring-line-strong">
            <div className="flex items-start gap-2">
              <ShieldCheck size={15} className={consistency.score >= 100 ? 'mt-0.5 text-success' : consistency.score >= 75 ? 'mt-0.5 text-warning' : 'mt-0.5 text-destructive'} />
              <div className="min-w-0">
                <p className="text-xs font-black uppercase text-ink-muted">İç veri sağlığı kontrolleri</p>
                <div className="mt-2 grid gap-1 text-xs text-ink-muted">
                  {consistency.checks.map((check) => (
                    <span key={check.label}>{check.ok ? '✓' : '✗'} {check.label}</span>
                  ))}
                </div>
              </div>
            </div>
          </div>
          <CardAliasPanel card={row} />
        </DeferredDetails>
        <DeferredDetails className="border-t border-line" summaryClassName="min-h-11 cursor-pointer py-3 text-sm font-semibold text-ink-muted" summary="Kayıt geçmişi">
          <p className="mb-3 text-xs text-ink-muted">Borcu değiştiren kayıtlar. Alışverişler için aşağıdaki son hareketler ve dönem özeti dökümünü açabilirsin.</p>
          <CardLedgerPanel card={row} onChanged={onChanged} formatAmount={formatAmount} maskText={(text) => maskAmountsInText(text, balancesHidden)} />
        </DeferredDetails>
      </> : null}
      </div>
    </article>
  )
}
