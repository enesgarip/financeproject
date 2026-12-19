import { Navigate, useLocation, useSearchParams } from 'react-router'
import { useUsageView } from '../app/usageStatistics'
import { FeatureDetails } from '../components/FeatureSection'
import { useBalancePrivacy } from '../hooks/useBalancePrivacy'
import { CalendarDays, CreditCard, Plus, Receipt } from 'lucide-react'
import { CrudPage, type FormField } from '../components/CrudPage'
import { FinancePaymentDrawer } from '../components/finance/FinancePaymentDrawer'
import { PaymentMatchStatus } from '../components/finance/PaymentMatchStatus'
import { ObligationsCalendar } from '../components/finance/ObligationsCalendar'
import { Alert } from '../components/ui/alert'
import { Badge } from '../components/ui/badge'
import { HeroNumber, SERIT_TEXT } from '../components/serit'
import { useFinanceSnapshot, useInvalidateFinanceSnapshot } from '../app/useFinanceSnapshot'
import { fetchCards, reconcileCardPaymentExpenses } from '../data/repositories/cardsRepo'
import { snapshotWindowStart } from '../data/repositories/financeSnapshotRepo'
import { saveCrudRow } from '../data/repositories/crudRepo'
import { sortPaymentAccounts } from '../services/financePaymentActions'
import type {
  Card as FinanceCard,
  Payment,
  PaymentAmountStatus,
  PaymentCategory,
  PaymentMethod,
  TransactionHistory,
} from '../types/database'
import { addMonths, dateInputValue, daysUntil, formatDate, startOfMonth } from '../utils/date'
import { formatSeritAmount, parseNativeNumber } from '../utils/formatCurrency'
import { buildCreditCardIdCheck, paymentOccurrenceInMonth, paymentUsesCreditCard, type CreditCardIdCheck } from '../utils/financeSummary'
import { sumTL } from '../utils/money'
import { buildPaymentEstimateSuggestion } from '../utils/paymentEstimate'
import { matchedPaymentsInMonth, paidPaymentIdsInMonth } from '../utils/paymentHistory'
import { buildPaymentObligation, type FinanceObligation, type FinanceObligationsInput } from '../utils/obligations'
import { Button } from '../components/ui/button'
import { useFinancePaymentDrawer } from '../hooks/useFinancePaymentDrawer'
import { lazy, Suspense, useCallback, useMemo, useState } from 'react'

const RegularExpensesPanel = lazy(() => import('./AnalysisPage.panels').then(module => ({ default: module.RegularExpensesPanel })))

const paymentCategoryOptions: { label: PaymentCategory; value: PaymentCategory }[] = [
  { label: 'Fatura', value: 'Fatura' },
  { label: 'Dijital üyelik', value: 'Dijital üyelik' },
  { label: 'Kira / aidat', value: 'Kira / aidat' },
  { label: 'Sigorta', value: 'Sigorta' },
  { label: 'Vergi / devlet', value: 'Vergi / devlet' },
  { label: 'Eğitim', value: 'Eğitim' },
  { label: 'Sağlık', value: 'Sağlık' },
  { label: 'Diğer', value: 'Diğer' },
]

const paymentMethodOptions: { label: string; value: PaymentMethod }[] = [
  { label: 'Kendim ödüyorum', value: 'manual' },
  { label: 'Banka talimatı', value: 'bank_auto' },
]

const amountStatusOptions: { label: string; value: PaymentAmountStatus }[] = [
  { label: 'Kesin tutar', value: 'exact' },
  { label: 'Tahmini / beklenen', value: 'estimated' },
]

type PlanningData = Omit<FinanceObligationsInput, 'payments'>

const EMPTY_PLANNING_DATA: PlanningData = {
  cards: [],
  loans: [],
  loanInstallments: [],
  debts: [],
  cardInstallments: [],
  cardStatements: [],
  cardStatementPayments: [],
}

const baseFields: FormField[] = [
  { name: 'title', label: 'Başlık', type: 'text', required: true },
  {
    name: 'category',
    label: 'Kategori',
    type: 'select',
    options: paymentCategoryOptions,
  },
  {
    name: 'payment_method',
    label: 'Ödeme yöntemi',
    type: 'select',
    options: paymentMethodOptions,
  },
  {
    name: 'amount_status',
    label: 'Tutar durumu',
    type: 'select',
    options: amountStatusOptions,
  },
  { name: 'amount', label: 'Tutar / tahmin', type: 'number', min: '0', step: '0.01' },
  { name: 'due_date', label: 'Sıradaki tarih', type: 'date', required: true },
  {
    name: 'recurrence',
    label: 'Tekrar',
    type: 'select',
    options: [
      { label: 'Tek seferlik', value: 'none' },
      { label: 'Her ay', value: 'monthly' },
    ],
  },
  {
    name: 'recurrence_day',
    label: 'Her ayın günü',
    type: 'day',
    visibleWhen: { field: 'recurrence', value: 'monthly' },
  },
  {
    name: 'recurrence_end_date',
    label: 'Bitiş tarihi',
    type: 'date',
    visibleWhen: { field: 'recurrence', value: 'monthly' },
  },
  { name: 'match_merchant', label: 'Bankadaki kurum / işyeri adı (isteğe bağlı)', type: 'text', visibleWhen: { field: 'payment_method', value: 'bank_auto' } },
  { name: 'match_reference', label: 'Abone / sözleşme numarası (isteğe bağlı)', type: 'text', visibleWhen: { field: 'payment_method', value: 'bank_auto' } },
  { name: 'match_amount', label: 'Ayırt edici sabit tutar (Apple gibi ortak işyerleri için)', type: 'number', min: '0.01', step: '0.01', visibleWhen: { field: 'payment_method', value: 'bank_auto' } },
  { name: 'note', label: 'Not', type: 'textarea' },
]

function validatePaymentForm(formData: FormData) {
  const errors: Record<string, string> = {}
  const amount = parseNativeNumber(formData.get('amount') || '0')
  const paymentMethod = formData.get('payment_method')
  const amountStatus = formData.get('amount_status')
  const canWaitForActualAmount = paymentMethod === 'bank_auto' && amountStatus === 'estimated'
  if (amount < 0) errors.amount = 'Tutar negatif olamaz.'
  if (amount <= 0 && !canWaitForActualAmount) errors.amount = 'Tutar 0’dan büyük olmalı.'
  if (formData.get('recurrence') === 'monthly' && !formData.get('recurrence_day')) {
    errors.recurrence_day = 'Aylık ödeme için gün seç.'
  }
  if (paymentMethod === 'bank_auto' && !String(formData.get('auto_source_card_id') ?? '').trim()) {
    errors.auto_source_card_id = 'Banka talimatı için bir kredi kartı seç.'
  }
  if (String(formData.get('match_amount') ?? '').trim() && parseNativeNumber(formData.get('match_amount') || '0') <= 0) {
    errors.match_amount = 'Ayırt edici tutar 0’dan büyük olmalı.'
  }
  return errors
}

async function getPaymentCards(): Promise<FinanceCard[]> {
  const result = await fetchCards()
  return sortPaymentAccounts(result.ok ? result.data : [])
}

function getPaymentScheduleLabel(payment: Payment) {
  if (payment.recurrence !== 'monthly') return 'Tek seferlik'

  const endDate = payment.recurrence_end_date ? ` · ${formatDate(payment.recurrence_end_date)} bitecek` : ''
  return `Aylık · Her ayın ${payment.recurrence_day ?? '-'}. günü${endDate}`
}

// BM-5: Kart talimatlı ödeme BİLGİLENDİRME kaydıdır; tahmini tutar proaktif
// karta yazılmaz. Gerçek kayıt SMS'ten (anlık) veya ekstre importundan (aylık
// kesin kapanış) gelir ve planı otomatik ilerletir. Aylık kart talimatında
// manuel ödeme düğmesi sunulmaz; eşleşme ayı geçmişin vade kanıtından okunur.
function isCardInstructedPayment(payment: Payment, isCreditCardId?: CreditCardIdCheck) {
  return paymentUsesCreditCard(payment, isCreditCardId)
}

function getPaymentAmountLabel(payment: Payment) {
  if (payment.amount <= 0 && payment.amount_status === 'estimated') return 'Tutar bekleniyor'
  const prefix = payment.amount_status === 'estimated' ? 'Yaklaşık ' : ''
  return `${prefix}${formatSeritAmount(payment.amount, { decimals: 2 })}`
}

function PaymentsOverview({ rows, transactionHistory }: { rows: Payment[]; transactionHistory: TransactionHistory[] }) {
  const { maskText } = useBalancePrivacy()
  // Tutarlar Şerit bileşenleri üzerinden biçimleniyor; gizlilik onların içinde.
  const summary = useMemo(() => {
    if (rows.length === 0) return null

    const currentMonth = startOfMonth(new Date())
    const nextMonthStart = startOfMonth(addMonths(currentMonth, 1))

    const pendingThisMonth = rows.filter((row) => paymentOccurrenceInMonth(row, currentMonth) !== null)

    const paidIds = paidPaymentIdsInMonth(transactionHistory, currentMonth)

    const monthStart = dateInputValue(currentMonth)
    const monthEnd = dateInputValue(nextMonthStart)
    const paidOneTimeThisMonth = rows.filter((row) =>
      row.recurrence !== 'monthly' &&
      row.status === 'ödendi' &&
      row.due_date >= monthStart && row.due_date < monthEnd,
    )

    const paidThisMonthCount = new Set([
      ...rows.filter((row) => paidIds.has(row.id)).map((row) => row.id),
      ...paidOneTimeThisMonth.map((row) => row.id),
    ]).size
    const totalThisMonth = pendingThisMonth.length + paidThisMonthCount

    const pendingTotal = sumTL(pendingThisMonth.map((row) => row.amount))
    const recurringCount = rows.filter((row) => row.recurrence === 'monthly').length
    const paidRate = totalThisMonth > 0 ? Math.min(100, (paidThisMonthCount / totalThisMonth) * 100) : 0
    const overdueCount = pendingThisMonth.filter((row) => {
      const remaining = daysUntil(row.due_date)
      return remaining !== null && remaining < 0
    }).length
    const nextPayment = [...pendingThisMonth].sort((a, b) => a.due_date.localeCompare(b.due_date))[0] as Payment | undefined
    const statusLabel = overdueCount > 0
      ? `${overdueCount} geciken`
      : pendingThisMonth.length > 0
        ? `${pendingThisMonth.length} bekleyen`
        : 'Bu ay kalan planlı ödeme yok'

    return { pendingThisMonth, paidThisMonthCount, pendingTotal, recurringCount, paidRate, overdueCount, nextPayment, statusLabel }
  }, [rows, transactionHistory])

  if (!summary) return null

  const { pendingThisMonth, paidThisMonthCount, pendingTotal, recurringCount, paidRate, overdueCount, nextPayment, statusLabel } = summary

  // Şerit (`3b`): kahraman = kalan yükümlülük, altında vade sayısı ve en yakını.
  const nextDays = nextPayment ? daysUntil(nextPayment.due_date) : null

  return (
    <section>
      <HeroNumber
        label="Kalan fatura ve planlı ödemeler"
        value={pendingTotal}
        tone={overdueCount > 0 ? 'danger' : 'ink'}
        // İlerleme yalnız gerçekten ödenen varsa çizilir; boş çubuk "hiç
        // ilerlemedin" gibi okunuyordu.
        progress={paidThisMonthCount > 0 ? paidRate : undefined}
        description={
          <>
            {pendingThisMonth.length} vade
            {nextDays !== null ? (
              <>
                {' '}
                · en yakını{' '}
                <span className="font-semibold" style={{ color: nextDays < 0 ? SERIT_TEXT.danger : SERIT_TEXT.ink }}>
                  {nextDays < 0 ? 'gecikti' : nextDays === 0 ? 'bugün' : `${nextDays} gün sonra`}
                </span>
              </>
            ) : null}
            {recurringCount > 0 ? ` · ${recurringCount} aylık tekrar` : null}
          </>
        }
      />

      <p className="mt-3.5 border-t border-line pt-3 text-[12.5px] text-ink-muted">
        <span className="font-semibold text-ink">{statusLabel}</span>
        {paidThisMonthCount > 0 ? ` · bu ay ${paidThisMonthCount} kayıt ödendi` : null}
        {nextPayment ? (
          <>
            {' '}
            · sıradaki <span className="text-ink">{nextPayment.title}</span> {formatDate(nextPayment.due_date)}{' '}
            <span className="serit-num font-semibold text-ink">{maskText(getPaymentAmountLabel(nextPayment))}</span>
          </>
        ) : null}
      </p>
    </section>
  )
}

export function PaymentsPage() {
  const location = useLocation()
  const [viewParams, setViewParams] = useSearchParams()
  const showPlans = viewParams.get('view') === 'plans' || viewParams.get('new') === '1'
  const methodFilter = showPlans ? paymentMethodOptions.find(item => item.value === viewParams.get('method')) : undefined
  function changeView(plans: boolean, create = false) {
    const params = new URLSearchParams(viewParams)
    params.delete('method')
    if (plans) params.set('view', 'plans')
    else params.delete('view')
    if (create) params.set('new', '1')
    else params.delete('new')
    setViewParams(params, { preventScrollReset: true })
  }
  useUsageView({ kind: 'tab', subject: showPlans ? 'payment-plans' : 'payment-due' })
  const { maskText, formatAmount } = useBalancePrivacy()
  const snapshotQuery = useFinanceSnapshot()
  const invalidateSnapshot = useInvalidateFinanceSnapshot()
  const { drawerProps, openPaymentDrawer } = useFinancePaymentDrawer('payments')
  /** Tahmini tutarı tazelenen ödeme (butonu kilitler). */
  const [updatingPaymentId, setUpdatingPaymentId] = useState<string | null>(null)
  const [matchMonth, setMatchMonth] = useState(() => startOfMonth(new Date()))

  const transactionHistory = snapshotQuery.data?.transactionHistory ?? []
  const monthMatches = useMemo(() => matchedPaymentsInMonth(
    snapshotQuery.data?.transactionHistory ?? [],
    matchMonth,
    snapshotQuery.data?.cardExpenses ?? [],
  ), [snapshotQuery.data, matchMonth])

  /**
   * Tahmini tutarı gerçekleşen ödemelerin ortasına çeker. Yalnız `amount`
   * değişir: tutar durumu "tahmini" kalır, çünkü hâlâ tahmindir — sadece
   * güncel bir tahmindir.
   */
  async function applyEstimate(
    payment: Payment,
    amount: number,
    reload: () => Promise<void>,
    setError: (message: string) => void,
  ) {
    setUpdatingPaymentId(payment.id)
    const result = await saveCrudRow('payments', { amount }, payment.id)
    setUpdatingPaymentId(null)

    if (!result.ok) {
      setError(result.error.message ?? 'Tahmini tutar güncellenemedi.')
      return
    }
    await reload()
    await invalidateSnapshot()
  }

  // Ortak finans snapshot'ından takvim girdisini türet: taksit/borç vadeleri
  // artan sırada, ekstrelerden yalnızca açık olanlar (eski sorgu davranışıyla bire bir).
  const planningData: PlanningData = useMemo(() => {
    const snapshot = snapshotQuery.data
    if (!snapshot) return EMPTY_PLANNING_DATA

    const byDueDate = (a: { due_date: string | null }, b: { due_date: string | null }) =>
      (a.due_date ?? '9999-12-31').localeCompare(b.due_date ?? '9999-12-31')

    return {
      cards: snapshot.cards,
      loans: snapshot.loans,
      loanInstallments: [...snapshot.loanInstallments].sort(byDueDate),
      debts: [...snapshot.debts].sort(byDueDate),
      cardInstallments: snapshot.cardInstallments,
      cardStatements: snapshot.cardStatements.filter((statement) => statement.status === 'open').sort(byDueDate),
      cardStatementPayments: snapshot.cardStatementPayments,
      salaryHistory: snapshot.salaryHistory,
    }
  }, [snapshotQuery.data])

  const planningLoading = snapshotQuery.isPending
  const planningError = snapshotQuery.error instanceof Error ? snapshotQuery.error.message : ''
  const loadPlanningData = useCallback(async () => {
    await invalidateSnapshot()
  }, [invalidateSnapshot])

  // Kredi kartı seçimi (banka talimatı için) dinamik olarak kartlardan üretilir.
  const formFields = useMemo<FormField[]>(() => {
    const creditCardOptions = [
      { value: '', label: 'Kart seç' },
      ...planningData.cards
        .filter((card) => card.card_type === 'kredi_karti')
        .map((card) => ({ value: card.id, label: `${card.bank_name} · ${card.card_name}` })),
    ]
    const cardField: FormField = {
      name: 'auto_source_card_id',
      label: 'Otomatik ödeme kartı',
      type: 'select',
      options: creditCardOptions,
      required: true,
      visibleWhen: { field: 'payment_method', value: 'bank_auto' },
      hint: (values) => values.auto_source_card_id
        ? creditCardOptions.find((option) => option.value === values.auto_source_card_id)?.label ?? null
        : null,
    }
    const result: FormField[] = []
    for (const field of baseFields) {
      result.push(field)
      if (field.name === 'payment_method') result.push(cardField)
    }
    return result
  }, [planningData.cards])

  // Talimatın "karta biner / nakit çıkar" ayrımı kaynak kartın türüne bakar;
  // kartlar yüklenmediyse undefined kalır ve eski varsayım (kredi kartı) geçerlidir.
  const isCreditCardId = useMemo(() => buildCreditCardIdCheck(planningData.cards), [planningData.cards])

  const cardLabelById = useCallback(
    (cardId: string | null) => {
      if (!cardId) return null
      const card = planningData.cards.find((item) => item.id === cardId)
      return card ? `${card.bank_name} · ${card.card_name}` : null
    },
    [planningData.cards],
  )

  async function openObligationPayment(obligation: FinanceObligation, reload: () => Promise<void>) {
    if (!obligation.action) return

    await openPaymentDrawer(obligation, {
      cards: planningData.cards.length > 0 ? planningData.cards : undefined,
      loadCards: planningData.cards.length > 0 ? undefined : getPaymentCards,
      reload,
      afterSuccess: loadPlanningData,
    })
  }

  // Eski oluşturma bağlantılarında, CrudPage `new` parametresini tükettiğinde
  // kayıtlı plan görünümünün ve açık formun korunması için görünümü sabitle.
  if (viewParams.get('new') === '1' && viewParams.get('view') !== 'plans') {
    const canonical = new URLSearchParams(viewParams)
    canonical.set('view', 'plans')
    return <Navigate to={{ pathname: location.pathname, search: `?${canonical.toString()}`, hash: location.hash }} replace state={location.state} />
  }

  return (
    <>
      <CrudPage
        table="payments"
        showList={showPlans}
        listFilter={methodFilter ? row => (row.payment_method ?? 'manual') === methodFilter.value : undefined}
        showToolbar={showPlans}
        pageTitle="Planlı ödemeler"
        pageLabel="Nakit takvimi"
        pageDescription="Fatura, kira ve tek seferlik yükümlülükleri vadeye göre planla ve ödeme akışını yönet."
        addLabel="Planlı ödeme ekle"
        fields={formFields}
        emptyTitle={methodFilter ? 'Bu ödeme yönteminde plan yok' : 'Henüz planlı ödeme yok'}
        emptyDescription="Yaklaşan kira, fatura veya tek seferlik ödemelerini buradan ekleyebilirsin."
        orderBy="due_date"
        validateForm={validatePaymentForm}
        afterSave={async (row, _action, helpers) => {
          if (row.payment_method === 'bank_auto') {
            const result = await reconcileCardPaymentExpenses()
            if (!result.ok) helpers.setError(`Plan kaydedildi; ${result.error.message}`)
          }
          await invalidateSnapshot()
          if (methodFilter && methodFilter.value !== row.payment_method) {
            const next = new URLSearchParams(viewParams)
            next.set('method', row.payment_method ?? 'manual')
            setViewParams(next, { replace: true })
          }
        }}
        afterDelete={async () => {
          await invalidateSnapshot()
        }}
        renderBeforeList={({ loading, rows, reload }) => {
          const payments = rows as Payment[]
          return (
            <div className="flex flex-col gap-3">
              {planningError ? <Alert variant="warning">{planningError}</Alert> : null}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex flex-wrap gap-1 rounded-xl border border-line bg-secondary/60 p-1" role="group" aria-label="Ödemeler bölümü">
                  <Button type="button" variant={!showPlans ? 'outline' : 'ghost'} aria-pressed={!showPlans} onClick={() => changeView(false)}>Vadeler</Button>
                  <Button type="button" variant={showPlans ? 'outline' : 'ghost'} aria-pressed={showPlans} onClick={() => changeView(true)}>Kayıtlı planlar</Button>
                </div>
                {showPlans ? (
                  <Button type="button" variant="outline" disabled={loading || snapshotQuery.isFetching}
                    onClick={() => void invalidateSnapshot()}>
                    {snapshotQuery.isFetching ? "Yenileniyor…" : "Planları ve eşleşmeleri yenile"}
                  </Button>
                ) : null}
                {!showPlans ? <Button type="button" onClick={() => changeView(true, true)}><Plus aria-hidden="true" />Planlı ödeme ekle</Button> : null}
              </div>
              {showPlans && <p className="text-sm text-ink-muted">Banka işlemiyle eşleşen kayıtları tekrar ödemen gerekmez.</p>}
              <div hidden={showPlans}><ObligationsCalendar
                loading={loading || planningLoading}
                data={{ ...planningData, payments }}
                onPayObligation={(obligation) => void openObligationPayment(obligation, reload)}
                onMonthChange={setMatchMonth}
              /></div>
              {showPlans && !loading && payments.length > 0 && <>
                <details className="rounded-xl border border-line bg-raised px-4">
                  <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold text-primary">Bu ayın özeti · tüm planlar</summary>
                  <div className="pb-4"><PaymentsOverview rows={payments} transactionHistory={transactionHistory} /></div>
                </details>
                <div role="group" aria-label="Ödeme yöntemine göre göster" className="flex flex-wrap gap-2">
                  {[{ label: 'Tümü', value: '' }, ...paymentMethodOptions].map(({ label, value }) =>
                    <button type="button" key={value} aria-pressed={(methodFilter?.value ?? '') === value}
                      className="min-h-11 rounded-lg border border-line bg-raised px-3 text-sm font-semibold aria-pressed:border-primary aria-pressed:bg-accent aria-pressed:text-primary"
                      onClick={() => {
                        const next = new URLSearchParams(viewParams)
                        if (value) next.set('method', value)
                        else next.delete('method')
                        setViewParams(next)
                      }}>{label}</button>)}
                </div>
              </>}
            </div>
          )
        }}
        renderAfterList={() => showPlans && snapshotQuery.data && !planningError ? (
          <div className="rounded-2xl border border-line bg-raised px-4 sm:px-5">
            <FeatureDetails id="abonelikler" summary="Abonelik adayları ve fiyat değişimleri" summaryClassName="min-h-11 cursor-pointer py-3 text-sm font-semibold text-primary">
              <Suspense fallback={<p role="status">Düzenli giderler yükleniyor…</p>}><RegularExpensesPanel data={snapshotQuery.data} /></Suspense>
            </FeatureDetails>
          </div>
        ) : null}
        getInitialValues={(row?: Payment) => ({
          title: row?.title ?? '',
          category: row?.category ?? 'Diğer',
          payment_method: row?.payment_method ?? methodFilter?.value ?? 'manual',
          amount_status: row?.amount_status ?? (row?.category === 'Fatura' ? 'estimated' : 'exact'),
          amount: row?.amount ?? 0,
          due_date: row?.due_date ?? dateInputValue(new Date()),
          recurrence: row?.recurrence ?? 'none',
          recurrence_day: row?.recurrence_day ?? (row?.due_date ? new Date(`${row.due_date}T00:00:00`).getDate() : new Date().getDate()),
          recurrence_end_date: row?.recurrence_end_date ?? '',
          auto_source_card_id: row?.auto_source_card_id ?? '',
          match_merchant: row?.match_merchant ?? '',
          match_reference: row?.match_reference ?? '',
          match_amount: row?.match_amount ?? '',
          status: row?.status ?? 'bekliyor',
          note: row?.note ?? '',
        })}
        mapForm={(formData, userId, editing) => {
          const recurrence = formData.get('recurrence') as Payment['recurrence']
          const paymentMethod = (formData.get('payment_method') as PaymentMethod | null) ?? 'manual'
          const autoSourceCardId = paymentMethod === 'bank_auto'
            ? (String(formData.get('auto_source_card_id') ?? '').trim() || null)
            : null

          return {
            user_id: userId,
            title: String(formData.get('title') ?? '').trim(),
            category: (formData.get('category') as PaymentCategory | null) ?? 'Diğer',
            payment_method: paymentMethod,
            amount_status: (formData.get('amount_status') as PaymentAmountStatus | null) ?? 'exact',
            amount: parseNativeNumber(formData.get('amount') || '0'),
            due_date: String(formData.get('due_date') ?? ''),
            status: recurrence === 'monthly' ? 'bekliyor' : (editing?.status ?? 'bekliyor'),
            recurrence,
            recurrence_day: recurrence === 'monthly' ? Number(formData.get('recurrence_day')) : null,
            recurrence_end_date: recurrence === 'monthly' ? String(formData.get('recurrence_end_date') ?? '') || null : null,
            auto_source_card_id: autoSourceCardId,
            match_merchant: paymentMethod === 'bank_auto' ? String(formData.get('match_merchant') ?? '').trim() || null : null,
            match_reference: paymentMethod === 'bank_auto' ? String(formData.get('match_reference') ?? '').trim() || null : null,
            match_amount: paymentMethod === 'bank_auto' && String(formData.get('match_amount') ?? '').trim() ? parseNativeNumber(formData.get('match_amount') || '0') : null,
            note: String(formData.get('note') ?? '') || null,
          }
        }}
        renderTitle={(row) => row.title}
        renderSubtitle={(row) => `${row.category} · ${row.status}`}
        renderDetails={(row) => [`Tutar: ${maskText(getPaymentAmountLabel(row))}`]}
        groupBy={(row) => row.category}
        flattenGroupsBelow={6}
        renderCard={(row, { menu, reload, setError }) => {
          const payment = row as Payment
          const autoCard = cardLabelById(payment.auto_source_card_id)
          const isAuto = payment.payment_method === 'bank_auto'
          const isPaid = payment.status === 'ödendi'
          const isRecurring = payment.recurrence === 'monthly'
          const obligation = buildPaymentObligation(payment, payment.due_date, planningData.cards)
          const remaining = daysUntil(new Date(`${payment.due_date}T00:00:00`))
          const isUrgent = remaining !== null && remaining >= 0 && remaining <= 3

          return (
            <article className={`rounded-2xl border bg-raised p-4 transition-all duration-250 hover:-translate-y-0.5 min-[390px]:p-5 ${isPaid ? 'border-success/20 opacity-70' : isUrgent ? 'border-warning/40' : 'border-line-strong'}`}>
              <div className="flex items-start gap-3">
                <div className={`grid size-10 shrink-0 place-items-center rounded-xl ${isPaid ? 'bg-success/12 text-success' : isAuto ? 'bg-info/12 text-info' : 'bg-page text-ink-muted'}`}>
                  {isAuto ? <CreditCard className="size-5" /> : <Receipt className="size-5" />}
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="line-clamp-2 text-base font-black leading-snug text-ink">{payment.title}</h2>
                  <p className="mt-0.5 text-xs leading-relaxed text-ink-muted">{payment.category} · {getPaymentScheduleLabel(payment)}</p>
                </div>
                <div className="shrink-0">{menu}</div>
              </div>

              <div className="mt-3 flex min-h-9 items-center justify-between gap-3">
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  {isPaid ? <Badge variant="success">Ödendi</Badge> : null}
                </div>
                {!isPaid && obligation.action ? (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => void openObligationPayment(obligation, reload)}
                    aria-label={`${payment.title} için ödeme kaydet`}
                  >
                    Ödeme kaydet
                  </Button>
                ) : null}
              </div>

              {isAuto && isRecurring ? <PaymentMatchStatus
                month={matchMonth}
                match={monthMatches.get(payment.id)}
                loading={planningLoading}
                error={Boolean(planningError)}
                historyAvailable={matchMonth > snapshotWindowStart()}
              /> : null}

              <div className="mt-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">Tutar</p>
                  <p className="mt-0.5 font-mono text-lg font-black tabular-nums text-ink">{maskText(getPaymentAmountLabel(payment))}</p>
                </div>
                <div className="flex items-center gap-1.5 text-xs font-semibold text-ink-muted">
                  <CalendarDays size={14} />
                  <span>{isRecurring && !isPaid ? 'Sıradaki: ' : ''}{formatDate(payment.due_date)}</span>
                  {isUrgent && !isPaid ? <Badge variant="warning" className="ml-1">{remaining} gün</Badge> : null}
                </div>
              </div>

              {/* Bayat "yaklaşık" tutar: uygulama gerçekte ne ödendiğini biliyor.
                  Kendiliğinden DEĞİŞTİRMEZ — planlı ödeme tutarı kullanıcının
                  taahhüdü, sessizce oynatmak "benim yazdığım sayı nerede?"
                  sorusunu doğururdu. */}
              {!isPaid ? (() => {
                const suggestion = buildPaymentEstimateSuggestion(payment, transactionHistory)
                if (!suggestion) return null
                const busy = updatingPaymentId === payment.id
                return (
                  <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 rounded-lg border border-dashed border-primary/30 bg-primary/5 px-2 py-1.5">
                    <p className="w-full text-[11px] text-ink-muted">
                      Son {suggestion.sampleCount} ödemeye göre önerilen tutar{' '}
                      <span className="font-semibold tabular-nums text-ink">
                        {formatAmount(suggestion.suggested)}
                      </span>{' '}
                      — tahmini güncelleyeyim mi?
                    </p>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void applyEstimate(payment, suggestion.suggested, reload, setError)}
                      className="tap-target ml-auto shrink-0 rounded-md px-2 py-1 text-[11px] font-bold text-primary hover:bg-primary/10 disabled:opacity-50"
                    >
                      {busy ? 'Güncelleniyor…' : 'Güncelle'}
                    </button>
                  </div>
                )
              })() : null}

              {isAuto && autoCard ? (
                <p className="mt-2.5 text-[11px] font-semibold text-info/70">
                  <CreditCard size={11} className="mr-1 inline" />
                  {autoCard}
                </p>
              ) : null}

              {!isPaid && isCardInstructedPayment(payment, isCreditCardId) ? (
                <p className="mt-2.5 text-[11px] font-medium text-ink-muted">
                  Talimat — SMS/ekstreyle otomatik işlenir.
                </p>
              ) : null}

            </article>
          )
        }}
      />

      <FinancePaymentDrawer {...drawerProps} />
    </>
  )
}
