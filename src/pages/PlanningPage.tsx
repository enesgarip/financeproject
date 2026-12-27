import { FeatureDetails, FeatureSection } from '../components/FeatureSection'
import { useMemo, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../auth/useAuth'
import { useFinanceSnapshot, useInvalidateFinanceSnapshot } from '../app/useFinanceSnapshot'
import { CrudPage, type FormField } from '../components/CrudPage'
import { saveCrudRow } from '../data/repositories/crudRepo'
import { fetchAccountEventsSince } from '../data/repositories/financePanelsRepo'
import { contributeToGoalBucket } from '../data/repositories/kasaBucketsRepo'
import { KasaModuPanel } from '../components/finance/KasaModuPanel'
import { SavingsGoalsPanel } from '../components/finance/SavingsGoalsPanel'
import { Button } from '../components/ui/button'
import { QueryError } from '../components/ui/query-error'
import { SkeletonCard, SkeletonHero } from '../components/ui/skeleton'
import type { Budget } from '../types/database'
import { expenseCategoryOptions } from '../utils/categories'
import { dateInputValue, endOfMonth, formatDate, startOfMonth } from '../utils/date'
import { parseNativeNumber } from '../utils/formatCurrency'
import { useBalancePrivacy } from '../hooks/useBalancePrivacy'
import { formatMonth } from '../utils/analysisView'
import { averageCategorySpend, budgetAnchorLabel, resolveBudgetRows } from '../utils/budgetAnchor'
import { buildBudgetSurplusBridge } from '../utils/budgetBridge'
import { buildFinancialPosition, buildMonthlyCashFlow, getCurrentSalary } from '../utils/financeSummary'
import { buildSafeToSpend } from '../utils/safeToSpend'
import { readSafeToSpendBuffer, useKasaBuckets, useKasaReserved } from '../hooks/useSafeToSpend'
import { bucketForGoal, isSameMonth } from '../utils/goalBucket'
import { findSalaryChangeCandidate, findSalaryDeposit } from '../utils/salaryDeposit'
import { SERIT_FILL, useSeritAmount, type SeritTone } from '../components/serit'
import { budgetExpenses, buildBudgetUsage } from '../utils/budgetAlerts'
import { averageMonthlyOutflow } from '../utils/goalTargetAnchor'
import { roundTL, sumTL } from '../utils/money'
import { BudgetProgress } from './AnalysisPage.panels'

/** Limit kuralı seçenekleri; maaş yüzdesi yalnız maaş kaydı varken sunulur
 *  (#157 çizgisi: veri yokken çıpa kaydetmek yerine seçenek hiç açılmaz). */
const ANCHOR_BASE_OPTIONS = [
  { value: 'manual', label: 'Sabit tutar' },
  { value: 'avg_spend', label: 'Son 3 ay ortalaması × çarpan' },
]
const SALARY_ANCHOR_OPTION = { value: 'salary_pct', label: 'Maaşın yüzdesi' }

function isAnchored(values: Record<string, string>) {
  return values.limit_anchor === 'avg_spend' || values.limit_anchor === 'salary_pct'
}

function monthStartValue(value: FormDataEntryValue | null) {
  const date = value ? new Date(`${String(value)}T00:00:00`) : new Date()
  return dateInputValue(startOfMonth(Number.isNaN(date.getTime()) ? new Date() : date))
}

export function PlanningPage() {
  const { hash, search } = useLocation()
  const [, setSearchParams] = useSearchParams()
  const { formatAmount } = useBalancePrivacy()
  const snapshotQuery = useFinanceSnapshot()
  const invalidateSnapshot = useInvalidateFinanceSnapshot()
  const seritAmount = useSeritAmount()
  const loading = snapshotQuery.isPending

  const missingTables = useMemo(
    () => snapshotQuery.data?.missingTables ?? [],
    [snapshotQuery.data],
  )

  const cardExpenses = useMemo(
    () => snapshotQuery.data ? budgetExpenses(snapshotQuery.data.cardExpenses, snapshotQuery.data.cardStatements) : [],
    [snapshotQuery.data],
  )

  // Likit nakit (banka + nakit varlık) ve bu ayki harcanabilir (safeToSpend).
  // Likit → kasa modu kova hesabı; surplus → birikim önerisi "ayır / ara ver" bağlamı.
  // Dashboard kahraman rakamıyla aynı hesap: tampon VE kasa rezervi birlikte
  // düşülür. Rezerv burada eksikti, yani aynı isimli sayı Dashboard'dakinden
  // ayrılmış rezerv kadar fazla çıkıyordu (Faz D4).
  const { reserved } = useKasaReserved()
  const { liquidCash, monthlySurplus } = useMemo(() => {
    const data = snapshotQuery.data
    if (!data) return { liquidCash: 0, monthlySurplus: undefined as number | undefined }
    const position = buildFinancialPosition(data)
    const cashFlow = buildMonthlyCashFlow(data)
    const surplus = buildSafeToSpend({
      liquidCash: position.totalCashAssets,
      expectedIncome: cashFlow.spendableIncome,
      remainingOutflow: cashFlow.remainingOutflow,
      buffer: readSafeToSpendBuffer(),
      reserved,
    }).amount
    return { liquidCash: position.totalCashAssets, monthlySurplus: cashFlow.unplacedCardIds.length ? undefined : surplus }
  }, [snapshotQuery.data, reserved])

  /**
   * "N aylık gider" çıpalı hedefin dayanağı: gerçekleşen aylık nakit çıkışının
   * ortalaması (cari ay hariç). Projeksiyon değil, geçmiş — acil fon hedefi
   * tahmine değil, gerçekten harcadığın paraya dayansın.
   */
  const monthlyOutflow = useMemo(() => {
    const data = snapshotQuery.data
    if (!data) return 0
    return averageMonthlyOutflow(data)
  }, [snapshotQuery.data])

  const { user } = useAuth()
  const userId = user?.id

  /** salary_pct çıpasının dayanağı: salary_history'nin bugünkü satırı. */
  const salaryAmount = useMemo(
    () => getCurrentSalary(snapshotQuery.data?.salaryHistory ?? [])?.amount ?? null,
    [snapshotQuery.data],
  )

  // Maaş günü şeridi: ayın ilk ~12 gününde, hesaba maaşa benzeyen giriş
  // düştüyse ve ayırması yapılmamış hedef kovası varsa tek satırlık dürtü.
  // Push'un ikizi ama uygulama İÇİ halkası: sessiz saat push'u sustursa da
  // kullanıcı sayfaya girince aynı sinyali görür. Tespit ±%10 bandıyla
  // (utils/salaryDeposit); sorgu yalnız pencere açıkken atılır.
  const todayDay = new Date().getDate()
  const monthStartIso = dateInputValue(startOfMonth())
  const salaryWindowOpen = todayDay <= 12 && Boolean(salaryAmount)
  const depositsQuery = useQuery({
    queryKey: ['salary-deposits', userId, monthStartIso],
    enabled: Boolean(userId) && salaryWindowOpen,
    queryFn: async () => {
      const result = await fetchAccountEventsSince(monthStartIso)
      return result.ok ? result.data : []
    },
  })
  const bucketsQuery = useKasaBuckets()
  const salaryStrip = useMemo(() => {
    if (!salaryWindowOpen) return null
    const match = findSalaryDeposit(depositsQuery.data ?? [], salaryAmount)
    if (!match) return null
    const goals = snapshotQuery.data?.savingsGoals ?? []
    const buckets = bucketsQuery.data ?? []
    const pending = goals.filter((goal) => {
      if (goal.status !== 'active') return false
      const bucket = bucketForGoal(goal.id, buckets)
      return bucket ? !isSameMonth(bucket.last_contribution_month, new Date()) : false
    })
    if (pending.length === 0) return null
    return { matchedAt: match.matchedAt, pendingCount: pending.length }
  }, [salaryWindowOpen, depositsQuery.data, salaryAmount, snapshotQuery.data, bucketsQuery.data])

  // Maaş değişikliği önerisi: ±%10 bandında yatış YOKKEN banda yakın bir giriş
  // varsa "maaşını güncelle" tek tık'ı. Uygulama sayıyı kendiliğinden
  // DEĞİŞTİRMEZ (#159 çizgisi); onay yeni salary_history satırı ekler.
  const [salaryUpdateBusy, setSalaryUpdateBusy] = useState(false)
  const [salaryUpdateError, setSalaryUpdateError] = useState('')
  const salaryChange = useMemo(() => {
    if (!salaryWindowOpen) return null
    return findSalaryChangeCandidate(depositsQuery.data ?? [], salaryAmount)
  }, [salaryWindowOpen, depositsQuery.data, salaryAmount])

  // Bütçe→hedef köprüsü: ayın son 3 gününde bütçe artığını tek tıkla kovaya.
  // Ayırınca (kova ay damgası normal aylık ayırmayla çakıştığı için) ay
  // işareti localStorage'a yazılır — aynı ay ikinci kez dürtmez.
  const queryClient = useQueryClient()
  const [bridgeBusy, setBridgeBusy] = useState(false)
  // Bütçe kayıt kartları ilerleme çubuklarını tekrar ediyordu (UX turu B24):
  // liste varsayılan gizli, "Kayıtları yönet" ile açılır (silme/düzenleme orada).
  const [manageBudgets, setManageBudgets] = useState(false)
  const [bridgeError, setBridgeError] = useState('')
  const [bridgeDoneMonth, setBridgeDoneMonth] = useState<string | null>(null)
  const bridgeMarkerKey = userId ? `denge:budget-bridge:${userId}:${monthStartIso.slice(0, 7)}` : null
  const bridgeDismissed =
    !bridgeMarkerKey || bridgeDoneMonth === monthStartIso || localStorage.getItem(bridgeMarkerKey) === '1'

  async function applyBudgetBridge(bucketId: string, amount: number) {
    setBridgeBusy(true)
    setBridgeError('')
    const result = await contributeToGoalBucket(bucketId, amount, user?.id ?? '')
    setBridgeBusy(false)
    if (!result.ok) {
      setBridgeError(result.error.message ?? 'Kovaya ayırma tamamlanamadı.')
      return
    }
    if (bridgeMarkerKey) localStorage.setItem(bridgeMarkerKey, '1')
    setBridgeDoneMonth(monthStartIso)
    void queryClient.invalidateQueries({ queryKey: ['kasa-buckets'] })
  }

  async function applySalaryChange(amount: number) {
    if (!userId) return
    setSalaryUpdateBusy(true)
    setSalaryUpdateError('')
    const result = await saveCrudRow(
      'salary_history',
      { user_id: userId, title: 'Maaş', amount, effective_date: monthStartIso, note: null },
      null,
    )
    setSalaryUpdateBusy(false)
    if (!result.ok) {
      setSalaryUpdateError(result.error.message ?? 'Maaş kaydı eklenemedi.')
      return
    }
    void snapshotQuery.refetch()
    // SalaryPage'in cache'li listesi bu sayfadan yazılan kaydı da görsün.
    void queryClient.invalidateQueries({ queryKey: ['crud-rows', 'salary_history'] })
  }

  // Bütçe formu: çıpa seçimi + koşullu alanlar + canlı "bugünkü karşılık"
  // önizlemesi (#157 desenindeki gibi — kural seçilirken sonucu görürsün).
  const budgetFields: FormField[] = useMemo(
    () => [
      { name: 'month', label: 'Ay', type: 'date', required: true },
      { name: 'category', label: 'Kategori', type: 'select', options: expenseCategoryOptions },
      {
        name: 'limit_anchor',
        label: 'Limit kaynağı',
        type: 'select',
        options: salaryAmount ? [...ANCHOR_BASE_OPTIONS, SALARY_ANCHOR_OPTION] : ANCHOR_BASE_OPTIONS,
      },
      {
        name: 'limit_amount',
        label: 'Aylık limit',
        type: 'number',
        min: '0',
        step: '0.01',
        required: true,
        visibleWhen: (values) => !isAnchored(values),
      },
      {
        name: 'limit_anchor_value',
        label: 'Çarpan / yüzde',
        type: 'number',
        min: '0',
        step: '0.01',
        required: true,
        visibleWhen: isAnchored,
      },
      {
        name: 'limit_preview',
        label: 'Bugünkü karşılık',
        type: 'computed',
        visibleWhen: isAnchored,
        formatComputed: (value: number | null) => (value === null ? '—' : formatAmount(value)),
        compute: (values) => {
          const factor = parseNativeNumber(values.limit_anchor_value)
          if (!factor || factor <= 0) return null
          if (values.limit_anchor === 'salary_pct') {
            return salaryAmount ? roundTL((salaryAmount * factor) / 100) : null
          }
          const monthDate = values.month ? new Date(`${values.month}T00:00:00`) : new Date()
          const base = averageCategorySpend(
            cardExpenses,
            values.category || expenseCategoryOptions[0]?.value || 'Diğer',
            Number.isNaN(monthDate.getTime()) ? new Date() : monthDate,
          )
          return roundTL(base * factor)
        },
      },
      { name: 'note', label: 'Not', type: 'textarea' },
    ],
    [salaryAmount, cardExpenses, formatAmount],
  )

  // Ay bütçesi toplamı: kategori limitlerinin ve harcamalarının toplamı.
  // "Hız" cümlesi ayın kaçıncı gününde olduğumuzla harcama oranını karşılaştırır —
  // %60 harcama ayın %30'unda alarm, %90'ında normaldir.
  const budgetTotals = useMemo(() => {
    const budgets = snapshotQuery.data?.budgets ?? []
    const usage = buildBudgetUsage(budgets, cardExpenses, new Date(), salaryAmount)
    if (usage.length === 0) return null

    const limit = sumTL(usage.map((item) => item.limit))
    const spent = sumTL(usage.map((item) => item.spent))
    if (limit <= 0) return null

    const usageRate = (spent / limit) * 100
    const today = new Date()
    const monthProgress = (today.getDate() / endOfMonth(today).getDate()) * 100
    const ahead = usageRate - monthProgress

    return {
      limit,
      spent,
      usageRate,
      tone: (usageRate > 100 ? 'danger' : usageRate >= 80 ? 'warning' : 'brand') as SeritTone,
      pace:
        ahead > 10
          ? `Ay ilerlemesi %${Math.round(monthProgress)}, bütçe kullanımı %${Math.round(usageRate)} — hız yüksek.`
          : ahead < -10
            ? `Ay ilerlemesi %${Math.round(monthProgress)}, bütçe kullanımı %${Math.round(usageRate)} — planın önündesin.`
            : `Ay ilerlemesi %${Math.round(monthProgress)}, bütçe kullanımı %${Math.round(usageRate)} — plana uygun gidiyorsun.`,
    }
  }, [snapshotQuery.data, cardExpenses, salaryAmount])

  const canManageBudgets = !missingTables.includes('budgets')
  const canManageGoals = !missingTables.includes('savings_goals')
  const topics = [
    ...(canManageBudgets ? [['#ay-butcesi', 'Bu ayın bütçesi']] : []),
    ...(canManageGoals ? [['#birikim-hedefleri', 'Birikim hedefleri']] : []),
    ['#kasa', 'Ayrılan para'],
  ]
  const selected = hash === '#aylik-hedef' ? '#birikim-hedefleri' : hash
  const topic = topics.find(([target]) => target === selected)?.[0] ?? topics[0][0]

  // Yükleniyorken paneller boş veriyle çizilmez; hata durumunda sıfırlarla
  // "normal" görünmek yerine `role="alert"` + "Tekrar dene" (denetim §6).
  if (loading) {
    return (
      <div
        role="status"
        aria-live="polite"
        aria-busy="true"
        aria-label="Plan verileri yükleniyor"
        className="space-y-6"
      >
        <span className="sr-only">Plan verileri yükleniyor</span>
        <SkeletonHero />
        <SkeletonCard lines={4} />
        <SkeletonCard lines={3} />
      </div>
    )
  }

  if (snapshotQuery.isError) {
    return (
      <QueryError
        title="Plan verileri yüklenemedi"
        message={snapshotQuery.error instanceof Error ? snapshotQuery.error.message : undefined}
        onRetry={() => void snapshotQuery.refetch()}
        retrying={snapshotQuery.isFetching}
      />
    )
  }

  return (
    <section className="space-y-6">
      <nav className="flex flex-wrap gap-2" aria-label="Planlama başlıkları">
        {topics.map(([target, label]) => <Link key={target} to={{ search, hash: target }} aria-current={topic === target ? 'page' : undefined}
          className="inline-flex min-h-11 items-center rounded-lg border border-line bg-raised px-3 text-sm font-semibold text-ink-muted hover:border-primary aria-[current=page]:border-primary aria-[current=page]:bg-accent aria-[current=page]:text-primary">{label}</Link>)}
      </nav>

      {topic === '#ay-butcesi' ? (
        <FeatureSection id="ay-butcesi" className="space-y-4">
          {budgetTotals ? (
            <div className="rounded-2xl border border-line bg-raised p-4 sm:p-5">
              <h2 className="text-lg font-semibold tracking-tight text-ink">Ay bütçesi</h2>
              <div className="mt-3 grid min-w-0 gap-2 sm:grid-cols-2" aria-label="Ay bütçesi harcama ve limit">
                {[{ label: 'Harcanan', amount: budgetTotals.spent }, { label: 'Limit', amount: budgetTotals.limit }].map(({ label, amount }) => (
                  <div className="min-w-0 rounded-xl bg-secondary/65 p-3" key={label}>
                    <p className="text-xs text-ink-muted">{label}</p>
                    <p className="serit-num mt-1 break-words text-[clamp(1.1rem,5.5vw,2rem)] font-semibold leading-tight tracking-tight text-ink">{seritAmount(amount).amount}<span className="ml-1 text-sm text-ink-muted">₺</span></p>
                  </div>
                ))}
              </div>
              <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-track" aria-hidden="true">
                <div
                  className="h-full rounded-full transition-[width] duration-200 ease-out"
                  style={{
                    width: `${Math.min(100, budgetTotals.usageRate)}%`,
                    background: SERIT_FILL[budgetTotals.tone],
                  }}
                />
              </div>
              <p className="mt-2.5 text-[13px] text-ink-muted">{budgetTotals.pace}</p>
            </div>
          ) : <h2 className="text-lg font-semibold tracking-tight text-ink">Ay bütçesi</h2>}
        </FeatureSection>
      ) : null}

      {topic === '#ay-butcesi' ? (
        <CrudPage
          table="budgets"
          afterSave={invalidateSnapshot}
          afterDelete={invalidateSnapshot}
          pageTitle="Bütçeler"
          pageLabel="Plan ve hedef"
          pageDescription="Kategori limitlerini ve birikim hedeflerini aylık ilerlemeyle birlikte yönet."
          addLabel="Bütçe ekle"
          fields={budgetFields}
          emptyTitle="Henüz bütçe yok"
          emptyDescription="Kategori bazlı aylık limit ekleyerek harcama takibini başlatabilirsin."
          orderBy="month"
          orderAscending={false}
          showList={manageBudgets}
          renderBeforeList={({ loading: crudLoading, rows, reload }) => {
            if (crudLoading) return null
            const bridge = bridgeDismissed
              ? null
              : buildBudgetSurplusBridge(
                  buildBudgetUsage(rows as Budget[], cardExpenses, new Date(), salaryAmount),
                  snapshotQuery.data?.savingsGoals ?? [],
                  bucketsQuery.data ?? [],
                )
            return (
              <>
                {bridge ? (
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-info/25 bg-info/8 px-3 py-2.5">
                    <p className="text-sm font-medium text-info">
                      Bu ay bütçelerden {formatAmount(bridge.surplus)} artmış görünüyor — {bridge.goalName} hedefine
                      ayırmak ister misin?
                    </p>
                    <button
                      type="button"
                      disabled={bridgeBusy}
                      onClick={() => void applyBudgetBridge(bridge.bucketId, bridge.surplus)}
                      className="shrink-0 rounded-lg bg-info px-3 py-1.5 text-xs font-bold text-white transition hover:bg-info/90 disabled:opacity-60"
                    >
                      {bridgeBusy ? 'Ayırılıyor...' : `${formatAmount(bridge.surplus)} ayır`}
                    </button>
                    {bridgeError ? (
                      <p role="alert" className="w-full text-xs font-medium text-warning">{bridgeError}</p>
                    ) : null}
                  </div>
                ) : null}
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-ink">Kategori limitleri</h3>
                {rows.length ? (
                  <Button type="button" variant="outline" size="sm" aria-expanded={manageBudgets} onClick={() => setManageBudgets((value) => !value)}>
                    {manageBudgets ? 'Kayıt listesini gizle' : 'Bütçe kayıtlarını yönet'}
                  </Button>
                ) : (
                  <Button type="button" size="sm" onClick={() => setSearchParams((previous) => {
                    const next = new URLSearchParams(previous)
                    next.set('new', '1')
                    return next
                  }, { preventScrollReset: true })}>Bütçe ekle</Button>
                )}
              </div>
              <BudgetProgress
                budgets={rows as Budget[]}
                expenses={cardExpenses}
                salary={salaryAmount}
                onUpdateLimit={async (budgetId, amount) => {
                  const result = await saveCrudRow('budgets', { limit_amount: amount }, budgetId)
                  if (!result.ok) throw new Error(result.error.message ?? 'Bütçe güncellenemedi.')
                  await reload()
                  void snapshotQuery.refetch()
                }}
                onRollover={async (rowsToCopy) => {
                  if (!userId) return
                  // Sıralı insert: birkaç satır, yarıda kalırsa kalanlar şeritte
                  // görünmeye devam eder (idempotent his; unique ay+kategori korur).
                  for (const row of rowsToCopy) {
                    const result = await saveCrudRow(
                      'budgets',
                      {
                        user_id: userId,
                        month: dateInputValue(startOfMonth()),
                        category: row.category,
                        limit_amount: row.limit_amount,
                        note: row.note,
                        limit_anchor: row.limit_anchor,
                        limit_anchor_value: row.limit_anchor_value,
                      },
                      null,
                    )
                    if (!result.ok) throw new Error(result.error.message ?? `${row.category} bütçesi taşınamadı.`)
                  }
                  await reload()
                  void snapshotQuery.refetch()
                }}
              />
              </>
            )
          }}
          getInitialValues={(row?: Budget) => ({
            month: row?.month ?? dateInputValue(startOfMonth()),
            category: row?.category ?? expenseCategoryOptions[0]?.value ?? 'Diğer',
            limit_anchor: row?.limit_anchor ?? 'manual',
            limit_amount: row?.limit_amount ?? 0,
            limit_anchor_value: row?.limit_anchor_value ?? '',
            note: row?.note ?? '',
          })}
          mapForm={(formData, userId) => {
            const anchor = String(formData.get('limit_anchor') ?? 'manual')
            const anchored = anchor === 'avg_spend' || anchor === 'salary_pct'
            return {
              user_id: userId,
              month: monthStartValue(formData.get('month')),
              category: String(formData.get('category') ?? 'Diğer'),
              limit_anchor: anchored ? anchor : 'manual',
              // Çıpalı satırda türetilebilen saklanmaz: limit 0'a çekilir (#157 deseni).
              limit_amount: anchored ? 0 : parseNativeNumber(formData.get('limit_amount')),
              limit_anchor_value: anchored ? parseNativeNumber(formData.get('limit_anchor_value')) : null,
              note: String(formData.get('note') ?? '') || null,
            }
          }}
          renderTitle={(row) => row.category}
          renderSubtitle={(row) => formatMonth(row.month)}
          renderDetails={(row) => {
            const [resolved] = resolveBudgetRows([row], cardExpenses, salaryAmount)
            const label = budgetAnchorLabel(row)
            return [`Limit: ${formatAmount(resolved.limit_amount)}${label ? ` · ${label}` : ''}`]
          }}
        />
      ) : null}

      {/* Maaş değişikliği önerisi: yeni tutar tek tıkla salary_history'e girer;
          maaş yüzdesi bütçe çıpaları ve nakit projeksiyonu da düzelir. */}
      {topic === '#ay-butcesi' && salaryChange ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-info/25 bg-info/8 px-3 py-2.5">
          <p className="text-sm font-medium text-info">
            {formatDate(salaryChange.matchedAt)} tarihinde {formatAmount(salaryChange.amount)} yattı — kayıtlı maaşın{' '}
            {formatAmount(salaryAmount ?? 0)}. Maaşın değişti mi?
          </p>
          <button
            type="button"
            disabled={salaryUpdateBusy}
            onClick={() => void applySalaryChange(salaryChange.amount)}
            className="shrink-0 rounded-lg bg-info px-3 py-1.5 text-xs font-bold text-white transition hover:bg-info/90 disabled:opacity-60"
          >
            {salaryUpdateBusy ? 'Güncelleniyor...' : `${formatAmount(salaryChange.amount)} olarak güncelle`}
          </button>
          {salaryUpdateError ? (
            <p role="alert" className="w-full text-xs font-medium text-warning">{salaryUpdateError}</p>
          ) : null}
        </div>
      ) : null}

      {/* Maaş günü dürtüsü: bilgi şeridi; aksiyon hedef kartlarındaki mevcut
          tek-tık "Ayır" akışıdır, burada ikinci bir yazma yolu açılmaz. */}
      {topic === '#birikim-hedefleri' && salaryStrip ? (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-info/25 bg-info/8 px-3 py-2.5">
          <p className="text-sm font-medium text-info">
            Maaş yattı görünüyor ({formatDate(salaryStrip.matchedAt)}) — {salaryStrip.pendingCount} hedefin bu ay
            ayırması bekliyor; aşağıdan tek tıkla ayırabilirsin.
          </p>
        </div>
      ) : null}

      {/* Varlık ve hesaplar hedefin "takip kaynağı" seçimi için gerekiyor;
          panel Supabase görmez, veriyi hazır snapshot'tan alır. */}
      {topic === '#birikim-hedefleri' ? (
        <FeatureSection id="birikim-hedefleri" aliases={['aylik-hedef']}><SavingsGoalsPanel
          monthlySurplus={monthlySurplus}
          assets={snapshotQuery.data?.assets ?? []}
          cards={snapshotQuery.data?.cards ?? []}
          monthlyOutflow={monthlyOutflow}
        /></FeatureSection>
      ) : null}

      {topic === '#kasa' && <FeatureDetails id="kasa" summary="Bağımsız ayrılan parayı yönet" className="rounded-2xl border border-line bg-raised px-4 sm:px-5" summaryClassName="min-h-11 cursor-pointer py-3 font-semibold text-primary">
        <div className="pb-4"><KasaModuPanel liquidCash={liquidCash} /></div>
      </FeatureDetails>}
    </section>
  )
}
