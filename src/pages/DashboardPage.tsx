/**
 * `/` ana sayfa orkestratörü. Görevi: veriyi tek snapshot'tan çekmek, saf
 * util'lere hesaplatmak ve sonucu panel bileşenlerine dağıtmak. Burada AĞIR
 * İŞ KURALI/MATEMATİK YAZMA — yeni hesap gerekiyorsa `src/utils/*`'a koy, buradan
 * çağır (bilanço/akış/sağlık için financeSummary.ts, yaklaşanlar için
 * dashboardUpcoming.ts, içgörü için dashboardInsights.ts...).
 *
 * Veri kaynağı: `useFinanceSnapshot` (TanStack Query). AYNI cache'i AnalysisPage
 * de paylaşır; bu sayfa süperseti kendi penceresine client-side daraltır.
 *
 * Hesap ownership tablosu ve UX/a11y sözleşmesi: docs/DASHBOARD_ARCHITECTURE.md
 * (yeni panel/hesap eklemeden önce oraya bak).
 */
import { AlertTriangle, CalendarDays, ChevronDown, History, RefreshCw } from 'lucide-react'
import { ForeignCardSmsNotice } from '../components/dashboard/ForeignCardSmsNotice'
import { MonthlySpendingPanel } from '../components/dashboard/MonthlySpendingPanel'
import { MonthlyBillsPanel } from '../components/dashboard/MonthlyBillsPanel'
import { FeatureSection } from '../components/FeatureSection'
import { v2 } from '../v2/enabled'
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ActivityTrackingPanel } from '../components/finance/ActivityTrackingPanel'
import { useFinanceSnapshot, useInvalidateFinanceSnapshot } from '../app/useFinanceSnapshot'
import type {
  AccountReconciliation,
  Asset,
  Budget,
  Card as FinanceCard,
  CardExpense,
  CardInstallment,
  CardStatementArchive,
  CardStatementPayment,
  Debt,
  Loan,
  LoanInstallment,
  Payment,
  SalaryHistory,
  SavingsGoal,
  SavingsGoalComponent,
  TransactionHistory,
} from '../types/database'
import { HistorySection } from '../components/dashboard/DashboardCards'
import { Link, useLocation, useSearchParams } from 'react-router'
import { MonthFocus } from '../components/dashboard/MonthFocus'
import { FocusActionPanel } from '../components/dashboard/DashboardInsights'
import { useBalancePrivacy } from '../hooks/useBalancePrivacy'
import { FinancePaymentDrawer } from '../components/finance/FinancePaymentDrawer'
import { useFinancePaymentDrawer } from '../hooks/useFinancePaymentDrawer'
import type { FinanceObligation } from '../utils/obligations'
import { StatementReminderPanel } from '../components/dashboard/StatementReminderPanel'
import { ReconciliationPanel } from '../components/dashboard/ReconciliationPanel'
import { Divider } from '../components/serit'
import { SeritOverview } from '../components/dashboard/SeritOverview'
import { buildMonthStrip, monthStripTone } from '../utils/dashboardMonthStrip'
import { useSafeToSpend } from '../hooks/useSafeToSpend'
import { useMarketRates } from '../hooks/useMarketRates'
import { formatSnapshotAge } from '../utils/marketRates'
import { addMonths, dateInputValue, endOfMonth, startOfMonth } from '../utils/date'
import {
  buildFinancialPosition,
  buildMonthlyCashFlow,
  totalCreditLimit,
} from '../utils/financeSummary'
import { buildAttentionLine } from '../utils/attention'
import { buildHealthCounts } from '../utils/dataHealthSummary'
import { buildFocusActions } from '../utils/dashboardInsights'
import { buildDashboardUpcomingItems } from '../utils/dashboardUpcoming'
import { buildStatementReminders } from '../utils/statementReminder'
import { SkeletonDashboard, SkeletonCard, Skeleton } from '../components/ui/skeleton'
import { CreditScoreReminder } from '../components/dashboard/CreditScoreReminder'
import { useOnlineStatus } from '../hooks/useOnlineStatus'
import { userMessage } from '../utils/userMessage'
import { QueryError } from '../components/ui/query-error'
import { discoverSubscriptions } from '../utils/subscriptionDiscovery'

type DashboardData = {
  assets: Asset[]
  cards: FinanceCard[]
  loans: Loan[]
  loanInstallments: LoanInstallment[]
  debts: Debt[]
  payments: Payment[]
  salaryHistory: SalaryHistory[]
  transactionHistory: TransactionHistory[]
  budgets: Budget[]
  cardExpenses: CardExpense[]
  cardInstallments: CardInstallment[]
  cardStatements: CardStatementArchive[]
  cardStatementPayments: CardStatementPayment[]
  savingsGoals: SavingsGoal[]
  savingsGoalComponents: SavingsGoalComponent[]
  accountReconciliations: AccountReconciliation[]
}

const emptyData: DashboardData = {
  assets: [],
  cards: [],
  loans: [],
  loanInstallments: [],
  debts: [],
  payments: [],
  salaryHistory: [],
  transactionHistory: [],
  budgets: [],
  cardExpenses: [],
  cardInstallments: [],
  cardStatements: [],
  cardStatementPayments: [],
  savingsGoals: [],
  savingsGoalComponents: [],
  accountReconciliations: [],
}

const Workspace = lazy(() => import('../v2/Workspace'))
const UPCOMING_DAYS = 30
const DASHBOARD_HISTORY_MONTHS = 3
const DASHBOARD_SPENDING_MONTHS = 4

export function DashboardPage() {
  const dashboardRef = useRef<HTMLElement>(null)
  // "Bugün" donuk kalmasın: PWA sekmesi gece boyunca açık kaldığında
  // `useMemo(..., [])` dünün tarihini gösteriyordu (gün sayacı, kalan gün,
  // günlük harcanabilir hepsi bir gün geride kalıyordu). Sekme öne geldiğinde
  // yerel gün değiştiyse yeniden hesaplanır.
  const [todayStamp, setTodayStamp] = useState(() => dateInputValue(new Date()))
  useEffect(() => {
    const syncToday = () => {
      if (document.visibilityState === 'hidden') return
      const next = dateInputValue(new Date())
      setTodayStamp((current) => (current === next ? current : next))
    }
    const timer = window.setInterval(syncToday, 60_000)
    document.addEventListener('visibilitychange', syncToday)
    window.addEventListener('focus', syncToday)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', syncToday)
      window.removeEventListener('focus', syncToday)
    }
  }, [])
  const monthMeta = useMemo(() => {
    const today = new Date(`${todayStamp}T00:00:00`)
    const daysInMonth = endOfMonth(today).getDate()
    const daysLeft = Math.max(1, daysInMonth - today.getDate())
    return { today, daysInMonth, daysLeft }
  }, [todayStamp])

  const snapshotQuery = useFinanceSnapshot()
  const online = useOnlineStatus()
  // Dikkat bandı tutarı metin içinde taşır; gizlilik modunda maskelenmeli (K1).
  const { maskText, formatAmount } = useBalancePrivacy()

  // Snapshot yıllık raporlar için geniş bir süperset taşır; dashboard daraltır.
  // (geçmiş 3 ay, harcamalar 4 ay, bütçe yalnızca içinde bulunulan ay).
  const data: DashboardData = useMemo(() => {
    const snapshot = snapshotQuery.data
    if (!snapshot) return emptyData

    const currentMonthStart = startOfMonth(new Date(`${todayStamp}T00:00:00`))
    const historyStart = addMonths(currentMonthStart, -DASHBOARD_HISTORY_MONTHS).getTime()
    const spendingStart = dateInputValue(addMonths(currentMonthStart, -DASHBOARD_SPENDING_MONTHS))
    const currentMonth = dateInputValue(currentMonthStart)

    return {
      assets: snapshot.assets,
      cards: snapshot.cards,
      loans: snapshot.loans,
      loanInstallments: snapshot.loanInstallments,
      debts: snapshot.debts,
      payments: snapshot.payments,
      salaryHistory: snapshot.salaryHistory,
      transactionHistory: snapshot.transactionHistory.filter((row) => new Date(row.occurred_at).getTime() >= historyStart),
      budgets: snapshot.budgets.filter((budget) => budget.month === currentMonth),
      cardExpenses: snapshot.cardExpenses.filter((expense) => expense.spent_at >= spendingStart),
      cardInstallments: snapshot.cardInstallments,
      cardStatements: snapshot.cardStatements,
      cardStatementPayments: snapshot.cardStatementPayments,
      savingsGoals: snapshot.savingsGoals,
      savingsGoalComponents: snapshot.savingsGoalComponents,
      accountReconciliations: snapshot.accountReconciliations,
    }
  }, [snapshotQuery.data, todayStamp])

  const loading = snapshotQuery.isPending
  const error = snapshotQuery.error instanceof Error ? snapshotQuery.error.message : ''

  const obligationInput = useMemo(() => ({
    cards: data.cards,
    payments: data.payments,
    loans: data.loans,
    loanInstallments: data.loanInstallments,
    debts: data.debts,
    cardInstallments: data.cardInstallments,
    cardStatements: data.cardStatements,
    cardStatementPayments: data.cardStatementPayments,
    salaryHistory: data.salaryHistory,
    accountReconciliations: data.accountReconciliations,
  }), [data.accountReconciliations, data.cardInstallments, data.cardStatementPayments, data.cardStatements, data.cards, data.debts, data.loanInstallments, data.loans, data.payments, data.salaryHistory])

  const summary = useMemo(() => {
    const position = buildFinancialPosition(data)
    const totalSharedCreditLimit = totalCreditLimit(data.cards)
    const creditUsageRate = totalSharedCreditLimit > 0 ? Math.min(100, (position.totalCreditCardDebt / totalSharedCreditLimit) * 100) : 0
    const cashFlow = buildMonthlyCashFlow(data)

    return {
      ...position,
      creditUsageRate,
      cashFlow,
    }
  }, [data])

  const upcomingItems = useMemo(() => {
    return buildDashboardUpcomingItems(obligationInput, UPCOMING_DAYS, monthMeta.today)
  }, [obligationInput, monthMeta.today])
  const outflowUpcoming = useMemo(() => upcomingItems.filter((item) => item.direction === 'outflow'), [upcomingItems])

  const focusActions = useMemo(
    () => buildFocusActions(data, summary.cashFlow, summary.creditUsageRate, outflowUpcoming),
    [data, summary.cashFlow, summary.creditUsageRate, outflowUpcoming],
  )
  const attentionLine = useMemo(() => buildAttentionLine(data, outflowUpcoming), [data, outflowUpcoming])

  // Şerit'teki yaklaşan vadeler yerinde ödensin: paylaşılan çekmece
  // (PaymentsPage/LoansPage ile aynı) sayfa değiştirmeden açılır, ödeme sonrası
  // snapshot cache'i tazelenir.
  const invalidateSnapshot = useInvalidateFinanceSnapshot()
  const { drawerProps, openPaymentDrawer } = useFinancePaymentDrawer('overview')
  const handleUpcomingPay = useCallback(
    (obligation: FinanceObligation) => {
      void openPaymentDrawer(obligation, {
        cards: data.cards,
        reload: async () => {
          await invalidateSnapshot()
        },
      })
    },
    [openPaymentDrawer, data.cards, invalidateSnapshot],
  )
  const healthCounts = useMemo(() => buildHealthCounts(data), [data])
  const subscriptionReviewIds = useMemo(() => discoverSubscriptions(data.cardExpenses, data.payments)
    .filter(candidate => candidate.isActive && candidate.status !== 'planned')
    .map(candidate => candidate.id), [data.cardExpenses, data.payments])

  // ── Şerit katmanı (yeni görsel dil, `2a`/`4e`) ──
  // Kahraman rakam SafeToSpendCard'ın hesabıdır; kart kaldırıldığı için hesap
  // ortak hook'a taşındı. Buradaki tek yeni türev ay şeridi.
  const safeToSpend = useSafeToSpend(summary.cashFlow, summary.totalCashAssets)
  // Net değerin içinde altın/döviz var; kur bayatsa rakam da bayattır. Uyarı
  // Varlıklar/Borçlar/Altın'daki RatesBanner'da vardı ama kahraman rakamın
  // olduğu ekranda hiç yoktu (Faz D3).
  const { snapshot: ratesSnapshot, isStale: ratesStale } = useMarketRates()
  const staleRatesLabel = ratesStale ? formatSnapshotAge(ratesSnapshot) : null
  const monthStrip = useMemo(
    () =>
      buildMonthStrip(
        upcomingItems.map((item) => ({
          id: item.id,
          title: item.title,
          amount: item.amount,
          sortTime: item.sortTime,
          tone: monthStripTone(item.obligation.kind),
        })),
      ),
    [upcomingItems],
  )
  const sortedUpcoming = useMemo(
    () => [...upcomingItems].sort((a, b) => a.sortTime - b.sortTime),
    [upcomingItems],
  )
  // Boş bir profilde güvenlik tamponundan doğan yapay eksi tutarı gösterme.
  const isOnboarding = summary.totalAssets <= 0
    && summary.totalDebts <= 0
    && summary.totalCreditCardDebt <= 0
    && !data.cards.some(card => card.card_type === 'banka_karti')
    && !data.assets.some(asset => asset.category === 'Nakit')
    && sortedUpcoming.length === 0
  const hasStatementReminders = useMemo(
    () => buildStatementReminders(data.cards, data.cardStatements).length > 0,
    [data.cards, data.cardStatements],
  )

  const [params] = useSearchParams()
  const { hash } = useLocation()
  const requested = params.get('odak')
  const view = !hash && requested && ['gecmis', 'nakit', 'faturalar'].includes(requested) ? requested : ''
  const dailyAllowance = Math.max(0, safeToSpend.amount) / monthMeta.daysLeft
  const historyOnly = view === 'gecmis'
  const [showDetails, setShowDetails] = useState(false)
  const [detailsEverOpened, setDetailsEverOpened] = useState(false)

  function toggleDetails() {
    if (!showDetails) setDetailsEverOpened(true)
    setShowDetails(!showDetails)
  }

  if (!online && !snapshotQuery.data) {
    return <QueryError title="Çevrimdışısın" message="Bu açılışta gösterilebilecek bir finans özeti yok. İnternete bağlandığında güncel veriler yüklenecek." onRetry={() => void snapshotQuery.refetch()} retrying={snapshotQuery.isFetching} />
  }
  if (loading) {
    if (v2) return <div className="v-column" role="status" aria-busy="true">
      <span className="text-sm text-ink-muted">Finans bilgilerin yükleniyor…</span>
      <div className="v-grid">
        <div className="v-column"><Skeleton className="h-44"/><SkeletonCard lines={4}/></div>
        <SkeletonCard lines={5}/>
      </div>
    </div>
    return <SkeletonDashboard />
  }

  if (v2 && snapshotQuery.isError && !snapshotQuery.data) {
    return <QueryError title="Finans bilgileri alınamadı" message="Bağlantını kontrol edip tekrar dene. Bu açılışta gösterilebilecek kayıt yok."
      onRetry={()=>void snapshotQuery.refetch()} retrying={snapshotQuery.isFetching}/>
  }
  if (error && !snapshotQuery.data) {
    return (
      <section
        role="alert"
        aria-live="assertive"
        className="rounded-2xl border border-destructive/20 bg-destructive/8 p-4 text-sm text-destructive"
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 gap-3">
            <AlertTriangle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <h2 className="font-black text-destructive">Özet yüklenemedi</h2>
              <p className="mt-1 leading-6 text-destructive/85">{userMessage(error)}</p>
              <p className="mt-1 leading-6 text-destructive/85">Bu açılışta gösterilebilecek son okuma yok. Bağlantı sağlandığında tekrar dene.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void snapshotQuery.refetch()}
            disabled={snapshotQuery.isFetching}
            className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-destructive/25 bg-raised px-4 text-sm font-black text-destructive transition hover:bg-destructive/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-60"
          >
            <RefreshCw className={`size-4 ${snapshotQuery.isFetching ? 'animate-spin' : ''}`} aria-hidden="true" />
            {snapshotQuery.isFetching ? 'Yenileniyor' : 'Tekrar dene'}
          </button>
        </div>
      </section>
    )
  }

  const detailsPanelId = 'dashboard-details-panel'

  return (
    <section ref={dashboardRef} tabIndex={-1} className="@container/ozet grid min-w-0 gap-4 sm:gap-5">
      {(!v2 || !params.has('bolum') || params.get('bolum') === 'bildirim') && <ForeignCardSmsNotice
        cards={error ? [] : data.cards}
        reconciliations={error ? [] : data.accountReconciliations}
        healthIssueIds={error ? [] : healthCounts.issueIds}
        subscriptionIds={error ? [] : subscriptionReviewIds}
        onLastTopicReviewed={() => dashboardRef.current?.focus({ preventScroll: true })}
      />}
      {v2 && error ? <div role="alert" className="v-retry">
        <div><strong>Son alınan bilgiler gösteriliyor.</strong><span>Güncel bakiyeler doğrulanamadı.</span></div>
        <button disabled={snapshotQuery.isFetching} onClick={()=>void snapshotQuery.refetch()}>{snapshotQuery.isFetching ? 'Yenileniyor…' : 'Tekrar dene'}</button>
      </div> : error ? <p role="alert" className="text-sm text-warning">Güncel özet alınamadı. Son başarılı okumadaki veriler gösteriliyor. {userMessage(error)}</p> : null}
      {/* Kapsam/risk uyarılarından sonra günlük odak: harcamalar, kategoriler ve faturalar. */}

      {attentionLine && (!v2 || !params.has('bolum')) ? (
        <div className="min-w-0">
          <p
            role="status"
            className="flex items-start gap-2.5 rounded-xl px-3.5 py-3 text-[13px] font-semibold"
            style={{
              color: attentionLine.tone === 'danger' ? 'var(--destructive)' : 'var(--warning)',
              background:
                attentionLine.tone === 'danger'
                  ? 'color-mix(in srgb, var(--destructive) 9%, transparent)'
                  : 'color-mix(in srgb, var(--warning) 9%, transparent)',
            }}
          >
            <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span className="min-w-0">{maskText(attentionLine.text)}</span>
          </p>
        </div>
      ) : null}

      {v2 && !hash && !view && !params.has('overview') ? (
        <Suspense fallback={<SkeletonDashboard />}>
          <Workspace page={params.get('bolum') ?? 'bugun'} summary={summary} cards={data.cards} expenses={data.cardExpenses} assets={data.assets}
            history={data.transactionHistory} actions={focusActions} upcoming={sortedUpcoming} onPay={handleUpcomingPay}
            stale={Boolean(error) || !online} available={online && !error && safeToSpend.calculationKnown ? safeToSpend.amount : null} daily={dailyAllowance}
            today={todayStamp} ratesAge={staleRatesLabel} onboarding={isOnboarding}/>
        </Suspense>
      ) : <>
      {!view && !error && !isOnboarding && safeToSpend.calculationKnown && (
        <Link to="/?odak=nakit" className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-line bg-raised p-4 hover:border-primary">
          <span className="text-sm font-semibold">{safeToSpend.amount < 0 ? 'Ay sonu açığı' : 'Günlük harcama payı'}</span>
          <strong className="serit-num break-words text-lg text-primary">{formatAmount(safeToSpend.amount < 0 ? Math.abs(safeToSpend.amount) : dailyAllowance)} →</strong>
        </Link>
      )}
      {!view && !error && <FocusActionPanel compact actions={focusActions} safeToSpendAmount={safeToSpend.amount} onboarding={isOnboarding} />}
      <MonthFocus month={summary.cashFlow.monthLabel} view={view} params={params} />
      <div hidden={!!view && view !== 'faturalar'} className={view ? 'min-w-0' : 'grid min-w-0 items-start gap-4 sm:gap-5 @min-[50rem]/ozet:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]'}>
        {!view && <FeatureSection id="aylik-harcamalar"><MonthlySpendingPanel cards={data.cards} today={monthMeta.today} unavailable={Boolean(error)} /></FeatureSection>}
        <FeatureSection id="aylik-faturalar"><MonthlyBillsPanel cards={data.cards} payments={data.payments} history={data.transactionHistory} expenses={data.cardExpenses} today={monthMeta.today} unavailable={Boolean(error)} onPay={handleUpcomingPay} /></FeatureSection>
      </div>

      <section hidden={!!view && view !== 'nakit'} aria-labelledby="dashboard-cash-title" className="min-w-0 rounded-2xl border border-line-strong bg-raised p-4 sm:p-6">
        <h2 id="dashboard-cash-title" className="mb-4 flex items-center gap-2.5 font-display text-base font-extrabold tracking-tight sm:mb-5 sm:text-lg">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary"><CalendarDays size={17} aria-hidden="true" /></span>
          Nakit ve yaklaşan vadeler
        </h2>
        <SeritOverview
          monthLabel={summary.cashFlow.monthLabel}
          today={monthMeta.today}
          daysInMonth={monthMeta.daysInMonth}
          safeToSpend={safeToSpend}
          pendingReceivables={summary.cashFlow.remainingReceivableIncome}
          reservedKnown={safeToSpend.reservedKnown}
          calculationKnown={safeToSpend.calculationKnown}
          isOnboarding={isOnboarding}
          buffer={safeToSpend.buffer}
          onBufferChange={safeToSpend.setBuffer}
          perDayAllowance={dailyAllowance}
          strip={monthStrip}
          upcoming={sortedUpcoming}
          priorityContent={view === 'nakit' && <FocusActionPanel compact actions={focusActions} safeToSpendAmount={safeToSpend.amount} onboarding={isOnboarding} />}
          statementDebt={summary.totalCardStatementDebt}
          netWorth={summary.netWorth}
          totalAssets={summary.totalAssets}
          totalDebts={summary.totalDebts}
          staleRatesLabel={staleRatesLabel}
          totalCashAssets={summary.totalCashAssets}
          cashFlowBreakdown={{ expectedIncome: summary.cashFlow.spendableIncome, remainingOutflow: summary.cashFlow.remainingOutflow, reserved: safeToSpend.reserved }}
          health={healthCounts}
          onPay={(item) => handleUpcomingPay(item.obligation)}
        />
      </section>

      {!view && <ActivityTrackingPanel compact />}

      <section hidden={!!view && !historyOnly} className="min-w-0 rounded-2xl border border-line-strong bg-raised">
        {historyOnly ? <h2 className="p-5 font-display text-lg font-bold">İşlem geçmişi</h2> : <button
          type="button"
          onClick={toggleDetails}
          aria-expanded={showDetails}
          aria-controls={detailsPanelId}
          className="flex min-h-14 w-full items-center gap-3 rounded-2xl px-4 py-3 text-left text-sm font-bold transition hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background sm:px-6"
        >
          <History size={18} className="shrink-0 text-primary" aria-hidden="true" />
          <span className="flex-1">{showDetails ? 'Ayrıntıları gizle' : 'Hatırlatıcılar ve işlem geçmişi'}</span>
          <ChevronDown size={16} aria-hidden="true" className={showDetails ? 'rotate-180 text-ink-muted' : 'text-ink-muted'} />
        </button>}

        <div id={detailsPanelId} hidden={!historyOnly && !showDetails}>
          {historyOnly || detailsEverOpened ? (
            <div className="grid min-w-0 gap-5 border-t border-line p-4 sm:p-6">
              {historyOnly && <HistorySection rows={data.transactionHistory} />}
              <CreditScoreReminder today={todayStamp} />
              <Divider label="Kart ödeme döngüsü" space="none" />
              <Link to="/kartlar?section=kartlar&cycle=1" className="inline-flex min-h-11 items-center text-sm font-semibold text-primary">Kart ödeme hazırlığı ve senaryosunu aç →</Link>
              {hasStatementReminders ? <StatementReminderPanel cards={data.cards} statements={data.cardStatements} /> : null}
              <Divider label="Banka karşılaştırması" space="none" />
              <ReconciliationPanel cards={data.cards} statements={data.cardStatements.filter(statement => statement.status === 'open')} />
              {!historyOnly && <Divider label="Geçmiş işlemler" space="none" />}
              {!historyOnly && <HistorySection rows={data.transactionHistory} />}
            </div>
          ) : null}
        </div>
      </section>
      </>}
      <FinancePaymentDrawer {...drawerProps} />
    </section>
  )
}
