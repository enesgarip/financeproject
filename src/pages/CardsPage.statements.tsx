import { matchedExpenseIds } from '../utils/paymentHistory'
import { useFinanceSnapshot } from '../app/useFinanceSnapshot'
import { CheckCircle2, Clock3, ReceiptText, XCircle } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Badge } from '../components/ui/badge'
import { Card as SurfaceCard, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import { HelpTooltip } from '../components/ui/help-tooltip'
import { useBalancePrivacy } from '../hooks/useBalancePrivacy'
import type { Card, CardExpense, CardInstallment, CardStatementArchive, CardStatementPayment } from '../types/database'
import { installmentChoicesWith } from '../utils/cardInstallmentCalendar'
import { buildPlannedInstallmentHint } from '../utils/installmentHorizon'
import {
  buildStatementPaidMap,
  openStatementsWithRemaining,
  statementPaidAmount,
  statementRemainingAmount,
} from '../utils/cardStatementPayments'
import { formatDate } from '../utils/date'
import { sumTL } from '../utils/money'
import { favoritesFirst } from '../utils/accountFavorites'
import { statementAwaitingProvision } from '../utils/cardProvisionPosting'
import { cardHelp } from './CardsPage.help'
import { statementPeriodLabel } from './CardsPage.helpers'

export function ProvisionReview(props: React.ComponentProps<typeof ProvisionPanel>) {
  const snapshot = useFinanceSnapshot()
  const matches = useMemo(() => matchedExpenseIds(snapshot.data?.transactionHistory ?? []), [snapshot.data])
  return <>
    {snapshot.isError && <p role="alert">Ödeme eşleşmeleri doğrulanamadı.</p>}
    {snapshot.isPending && <p role="status">Ödeme eşleşmeleri kontrol ediliyor…</p>}
    <ProvisionPanel {...props} matches={matches} matchingReady={snapshot.isSuccess} />
  </>
}

function similarityKey(expense: CardExpense) {
  return JSON.stringify([expense.card_id, expense.spent_at.slice(0, 10), Number(expense.amount),
    expense.description.trim().toLocaleLowerCase('tr-TR').replace(/\s+/g, ' ')])
}

export function ProvisionPanel({
  matches = new Set<string>(),
  matchingReady = true,
  rows,
  provisions,
  installments = [],
  statements = [],
  loading,
  actionId,
  onPost,
  onPostAll,
  onCancel,
  onSetInstallments,
  onImportStatement,
}: {
  matches?: Set<string>
  matchingReady?: boolean
  rows: Card[]
  provisions: CardExpense[]
  /** Planlı taksitler: taksit seçiminde "aylık yükün X → Y olur" bağlamı için. */
  installments?: CardInstallment[]
  statements?: CardStatementArchive[]
  loading: boolean
  actionId: string | null
  onPost: (expense: CardExpense) => void
  onPostAll: (expenses: CardExpense[]) => void
  onCancel: (expense: CardExpense) => void
  onSetInstallments: (expense: CardExpense, installmentCount: number) => void
  onImportStatement: (card: Card) => void
}) {
  const { formatAmount, maskText } = useBalancePrivacy()
  const [selectedCardId, setSelectedCardId] = useState('all')
  const pending = provisions.filter((expense) => expense.status === 'provision')
  const cardsById = useMemo(() => new Map(rows.map((card) => [card.id, card])), [rows])
  const pendingCardIds = useMemo(() => new Set(pending.map((expense) => expense.card_id)), [pending])
  const pendingCountsByCard = useMemo(() => {
    const counts = new Map<string, number>()
    pending.forEach((expense) => counts.set(expense.card_id, (counts.get(expense.card_id) ?? 0) + 1))
    return counts
  }, [pending])
  const filterCards = useMemo(
    () => favoritesFirst(rows.filter((card) => pendingCardIds.has(card.id))),
    [pendingCardIds, rows],
  )
  const activeCardId = selectedCardId === 'all' || pendingCardIds.has(selectedCardId) ? selectedCardId : 'all'
  const [review, setReview] = useState('all')
  const cardPending = activeCardId === 'all'
    ? pending
    : pending.filter((expense) => expense.card_id === activeCardId)
  const counts = new Map<string, number>()
  for (const expense of cardPending) {
    const key = similarityKey(expense)
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  const repeated = (expense: CardExpense) => (counts.get(similarityKey(expense)) ?? 0) > 1
  const matched = (expense: CardExpense) => matches.has(expense.id)
  const groups = [
    { id: 'all', title: 'Tümü', items: cardPending },
    ...(matchingReady ? [{ id: 'pending', title: 'Bağlantı bulunamadı', items: cardPending.filter(item => !matched(item)) },
    { id: 'matched', title: 'Eşleşen', items: cardPending.filter(matched) }] : []),
    { id: 'similar', title: 'Olası tekrar', items: cardPending.filter(repeated) },
  ]
  const visiblePending = groups.find(group => group.id === review)?.items ?? []
  const postablePending = visiblePending.filter(expense => !repeated(expense) && !statementAwaitingProvision(expense, statements))
  const totalProvision = sumTL(visiblePending.map((expense) => expense.amount))
  if (loading && pending.length === 0) {
    return (
      <SurfaceCard className="border-warning/20">
        <CardContent className="p-4 text-sm text-ink-muted">Provizyonlar yükleniyor...</CardContent>
      </SurfaceCard>
    )
  }

  if (pending.length === 0) return <p className="text-sm text-ink-muted">Bekleyen provizyon yok.</p>

  return (
    <SurfaceCard className="border-warning/20">
      <CardHeader className="pb-0">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <CardTitle className="flex items-center gap-2 text-base">
              <Clock3 size={17} />
              Provizyondaki işlemler
              <HelpTooltip title="Provizyondaki işlemler" content={cardHelp.provisionsPanel} />
            </CardTitle>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-2">
            <Badge variant="secondary">{formatAmount(totalProvision)}</Badge>
            <button
              type="button"
              onClick={() => onPostAll(postablePending)}
              disabled={Boolean(actionId) || postablePending.length === 0}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-success px-2.5 py-1.5 text-xs font-semibold text-white disabled:opacity-60 hover:bg-success/90"
            >
              <CheckCircle2 size={13} />
              {actionId === 'post-all'
                ? 'Aktarılıyor...'
                : postablePending.length < visiblePending.length
                  ? `Uygunları aktar (${postablePending.length})`
                  : 'Tümünü aktar'}
            </button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-2 pt-2">
        {filterCards.length > 1 ? (
          <label className="flex items-center justify-between gap-3 rounded-xl border border-line bg-page px-3 py-2 text-xs font-semibold text-ink-muted">
            Kart filtresi
            <select
              aria-label="Provizyonları karta göre filtrele"
              value={activeCardId}
              onChange={(event) => { setSelectedCardId(event.target.value); setReview('all') }}
              className="min-w-0 max-w-[70%] rounded-lg border border-line-strong bg-raised px-2.5 py-1.5 text-xs font-semibold text-ink"
            >
              <option value="all">Tüm kartlar ({pending.length})</option>
              {filterCards.map((card) => (
                <option key={card.id} value={card.id}>
                  {card.is_favorite ? '♥ ' : ''}{maskText(card.bank_name)} · {maskText(card.card_name)} ({pendingCountsByCard.get(card.id) ?? 0})
                </option>
              ))}
            </select>
          </label>
        ) : null}
        <div role="group" aria-label="Bekleyen provizyonları incele" className="flex flex-wrap gap-1">
          {groups.map(group => <button key={group.id} type="button" aria-pressed={review === group.id}
            onClick={() => setReview(group.id)}
            className="min-h-11 rounded-lg px-3 text-xs font-semibold aria-pressed:bg-primary aria-pressed:text-primary-foreground">
            {group.title} ({group.items.length})
          </button>)}
        </div>
        {visiblePending.some(repeated) && <p className="text-xs text-ink-muted">Aynı kart, gün, tutar ve iş yerine sahip işlemler toplu aktarıma dahil edilmez. Her birini ayrı kontrol et.</p>}
        {!visiblePending.length && <p className="text-sm text-ink-muted">Bu grupta işlem yok.</p>}
        {visiblePending.map((expense) => {
          const card = cardsById.get(expense.card_id)
          const postActionId = `post-${expense.id}`
          const cancelActionId = `cancel-${expense.id}`
          const installmentsActionId = `installments-${expense.id}`
          const canInstall = card?.card_type === 'kredi_karti'
          const installmentCount = Math.max(1, expense.installment_count)
          const installmentChoices = installmentChoicesWith(installmentCount)
          const horizonHint = canInstall
            ? buildPlannedInstallmentHint(installments, { amount: expense.amount, count: installmentCount })
            : null
          const awaitingStatement = statementAwaitingProvision(expense, statements)

          return (
            <div key={expense.id} className="rounded-xl border border-warning/15 bg-warning/8 px-3 py-2.5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  {matched(expense) && <p className="text-xs font-semibold text-success">Ödemeyle eşleşti</p>}
                  {repeated(expense) && <p className="text-xs font-semibold text-warning">Olası tekrar</p>}
                  <p className="break-words text-sm font-bold text-ink">{maskText(expense.description)}</p>
                  <p className="mt-0.5 break-words text-xs text-ink-muted">
                    {card ? maskText(`${card.bank_name} · ${card.card_name}`) : 'Kart'} · {formatDate(expense.spent_at)}
                  </p>
                </div>
                <span className="shrink-0 rounded-lg bg-raised px-2 py-1 text-xs font-bold tabular-nums text-ink ring-1 ring-line-strong">
                  {formatAmount(expense.amount)}
                </span>
              </div>
              {canInstall ? (
                <details className="mt-1">
                  <summary className="min-h-11 cursor-pointer py-3 text-xs font-semibold text-ink-muted">{installmentCount === 1 ? 'Tek çekim · Taksit seç' : `${installmentCount} taksit · ${formatAmount(expense.amount / installmentCount)}/ay`}</summary>
                  <div className="flex flex-wrap items-center gap-2">
                  <label className="flex items-center gap-1.5 text-xs font-medium text-ink-muted">
                    Taksit
                    <select
                      value={installmentCount}
                      onChange={(event) => onSetInstallments(expense, Number(event.target.value))}
                      disabled={Boolean(actionId)}
                      className="min-h-11 rounded-lg border border-line-strong bg-raised px-2 py-1 text-xs font-semibold tabular-nums text-ink disabled:opacity-60"
                    >
                      {installmentChoices.map((count) => (
                        <option key={count} value={count}>
                          {count === 1 ? 'Tek çekim' : `${count} taksit`}
                        </option>
                      ))}
                    </select>
                  </label>
                  {actionId === installmentsActionId ? (
                    <span className="text-xs text-ink-muted">Kaydediliyor...</span>
                  ) : installmentCount > 1 ? (
                    <span className="text-xs text-ink-muted tabular-nums">
                      {installmentCount} × {formatAmount(expense.amount / installmentCount)}
                    </span>
                  ) : null}
                  </div>
                  {horizonHint ? <p className="mt-1.5 text-xs font-semibold tabular-nums text-ink-muted">Aylık taksit yükün {formatAmount(horizonHint.baseMonthly)} → {formatAmount(horizonHint.newMonthly)} ({horizonHint.months} ay)</p> : null}
                </details>
              ) : null}
              {awaitingStatement ? (
                <div className="mt-2 rounded-lg border border-info/20 bg-info/8 px-2.5 py-2 text-xs text-info">
                  <p className="font-semibold">Ekstre içe aktarma bekleniyor</p>
                  <p className="mt-0.5">{formatDate(awaitingStatement.statement_date)} tarihli ekstreye ait olabilir; yeni döneme taşınmaması için kesinleştirme kapatıldı.</p>
                  {card ? (
                    <button type="button" onClick={() => onImportStatement(card)} className="mt-1.5 font-bold underline underline-offset-2">
                      Ekstreyi içe aktar
                    </button>
                  ) : null}
                </div>
              ) : null}
              <div className="mt-2 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onPost(expense)}
                  disabled={Boolean(actionId) || Boolean(awaitingStatement)}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-success px-3 py-2 text-xs font-semibold text-white disabled:opacity-60 hover:bg-success/90"
                >
                  <CheckCircle2 size={14} />
                  {actionId === postActionId ? 'İşleniyor...' : awaitingStatement ? 'Kesinleştirme kapalı' : 'Kesinleştir'}
                </button>
                <button
                  type="button"
                  onClick={() => onCancel(expense)}
                  disabled={Boolean(actionId)}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-destructive/25 bg-destructive/8 px-3 py-2 text-xs font-semibold text-destructive transition hover:bg-destructive/15 disabled:opacity-50"
                >
                  <XCircle size={14} />
                  {actionId === cancelActionId ? 'İşleniyor...' : 'İptal et'}
                </button>
              </div>
            </div>
          )
        })}
      </CardContent>
    </SurfaceCard>
  )
}

export function StatementPanel({
  rows,
  statements,
  statementPayments = [],
  loading,
  actionId,
  onPay,
}: {
  rows: Card[]
  statements: CardStatementArchive[]
  /** Kısmi ekstre ödemeleri (K7): satırlar kalan borcu gösterir. */
  statementPayments?: CardStatementPayment[]
  loading: boolean
  actionId: string | null
  onPay: (statement: CardStatementArchive, card: Card) => void
}) {
  const { formatAmount } = useBalancePrivacy()
  const cardsById = useMemo(() => new Map(rows.map((card) => [card.id, card])), [rows])
  const paidByArchive = useMemo(() => buildStatementPaidMap(statementPayments), [statementPayments])
  const openStatements = openStatementsWithRemaining(statements, paidByArchive)
    .sort((a, b) => (a.due_date ?? a.statement_date).localeCompare(b.due_date ?? b.statement_date))
  const totalOpenAmount = sumTL(openStatements.map((statement) => statementRemainingAmount(statement, paidByArchive)))

  if (loading && openStatements.length === 0) {
    return (
      <SurfaceCard className="border-success/20">
        <CardContent className="p-4 text-sm text-ink-muted">Ekstreler yükleniyor...</CardContent>
      </SurfaceCard>
    )
  }

  if (openStatements.length === 0) return null

  return (
    <SurfaceCard className="border-success/20">
      <CardHeader className="pb-0">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <CardTitle className="flex items-center gap-2 text-base">
              <ReceiptText size={17} />
              Açık ekstreler
              <HelpTooltip title="Açık ekstreler" content={cardHelp.openStatements} />
            </CardTitle>
          </div>
          <Badge variant="secondary">{formatAmount(totalOpenAmount)}</Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-2 pt-2">
        {openStatements.map((statement) => {
          const card = cardsById.get(statement.card_id)
          if (!card) return null

          return (
            <div key={statement.id} className="rounded-xl border border-success/15 bg-success/8 px-3 py-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-ink">{card.card_name}</p>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    {card.bank_name} - {statementPeriodLabel(statement)} - son ödeme {formatDate(statement.due_date)}
                  </p>
                </div>
                <span className="shrink-0 rounded-lg bg-raised px-2 py-1 text-xs font-bold tabular-nums text-ink ring-1 ring-line-strong">
                  {formatAmount(statementRemainingAmount(statement, paidByArchive))}
                </span>
              </div>
              {statementPaidAmount(statement, paidByArchive) > 0 ? (
                <p className="mt-1 text-[11px] text-ink-muted">
                  {formatAmount(statementPaidAmount(statement, paidByArchive))} ödendi ·{' '}
                  {formatAmount(statement.statement_debt_amount)} ekstre tutarı
                </p>
              ) : null}
              <div className="mt-3 flex justify-end">
                <button
                  type="button"
                  onClick={() => onPay(statement, card)}
                  disabled={Boolean(actionId)}
                  className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-success px-3 py-2 text-xs font-semibold text-white disabled:opacity-60 hover:bg-success/90"
                >
                  <CheckCircle2 size={14} />
                  {actionId === statement.id ? 'İşleniyor...' : 'Ekstreyi öde'}
                </button>
              </div>
            </div>
          )
        })}
      </CardContent>
    </SurfaceCard>
  )
}

/** Kesilmiş ekstre arşivi (açık + ödenmiş). Ekstreler sekmesinin kalıcı içeriği;
 *  daha önce Analiz → Detay'ın dibinde saklanıyordu, asıl yeri burası. */
export function StatementArchivePanel({ rows, statements }: { rows: Card[]; statements: CardStatementArchive[] }) {
  const { formatAmount } = useBalancePrivacy()
  const cardsById = useMemo(() => new Map(rows.map((card) => [card.id, card])), [rows])
  const archives = [...statements]
    .sort((a, b) => b.statement_date.localeCompare(a.statement_date))
    .slice(0, 8)

  return (
    <SurfaceCard className="border-line-strong">
      <CardHeader className="pb-0">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <CardTitle className="flex items-center gap-2 text-base">
              <ReceiptText size={17} />
              Ekstre arşivi
              <HelpTooltip title="Ekstre arşivi" content={cardHelp.statementArchive} />
            </CardTitle>
          </div>
          <Badge variant="secondary">{archives.length} kayıt</Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-2 pt-2">
        {archives.length === 0 ? (
          <p className="rounded-xl bg-page p-3 text-sm text-ink-muted">Ekstre kesildiğinde arşiv burada tutulur.</p>
        ) : (
          archives.map((archive) => {
            const card = cardsById.get(archive.card_id)
            return (
              <div key={archive.id} className="rounded-xl bg-page px-3 py-2 text-sm">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-ink">{card?.card_name ?? 'Kart'}</p>
                    <p className="mt-0.5 text-xs text-ink-muted">
                      {formatDate(archive.statement_date)} · son ödeme {formatDate(archive.due_date)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Badge variant={archive.status === 'open' ? 'secondary' : 'outline'}>
                      {archive.status === 'open' ? 'Açık' : 'Ödendi'}
                    </Badge>
                    <span className="whitespace-nowrap rounded-lg bg-page px-2 py-1 font-mono text-xs font-bold tabular-nums text-ink ring-1 ring-line-strong">
                      {formatAmount(archive.statement_debt_amount)}
                    </span>
                  </div>
                </div>
              </div>
            )
          })
        )}
      </CardContent>
    </SurfaceCard>
  )
}
