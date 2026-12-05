import { normalizeSearchText } from '../utils/searchText'
import { DeferredDetails } from '../components/ui/deferred-details'
import { FeatureDetails } from '../components/FeatureSection'
import { Link, useSearchParams } from 'react-router'
import { useBalancePrivacy } from '../hooks/useBalancePrivacy'
import { Briefcase, CreditCard, FolderKanban, HeartPulse, Palette, PawPrint, Plane, Plus, Trash2, Wallet, type LucideIcon } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useExpenseContexts, useInvalidateExpenseContexts } from '../app/useExpenseContexts'
import { useAuth } from '../auth/useAuth'
import { Alert } from '../components/ui/alert'
import { Badge } from '../components/ui/badge'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import { Input, Select } from '../components/ui/input'
import { Skeleton } from '../components/ui/skeleton'
import { useConfirmDialog } from '../components/ui/use-confirm-dialog'
import { useToast } from '../components/ui/toast'
import { fetchTaggableCardExpenses } from '../data/repositories/cardsRepo'
import {
  deleteContextExpense,
  deleteExpenseContext,
  insertContextExpense,
  insertExpenseContext,
  setCardExpenseContext,
  setExpenseContextCompleted,
} from '../data/repositories/expenseContextsRepo'
import type { CardExpense, ExpenseContext, ExpenseContextKind } from '../types/database'
import { dateInputValue, formatDate } from '../utils/date'
import {
  EXPENSE_CONTEXT_KINDS,
  contextCategories,
  contextKindLabel,
  contextKindTimeboxed,
  type ExpenseContextSummary,
} from '../utils/expenseContexts'
import { parseNumber } from '../utils/formatCurrency'

/** Tür → ikon (registry saf util olduğu için ikon eşlemesi UI katmanında). */
const KIND_ICONS: Record<ExpenseContextKind, LucideIcon> = {
  pet: PawPrint,
  health: HeartPulse,
  hobby: Palette,
  business: Briefcase,
  travel: Plane,
  project: FolderKanban,
}

/** Tür adına göre isim alanı ipucu. */
function namePlaceholder(kind: ExpenseContextKind): string {
  if (kind === 'pet') return 'Adı (ör. Luna)'
  if (kind === 'travel') return 'Gezi adı (ör. Kapadokya)'
  if (kind === 'project') return 'Proje adı'
  return 'Ad'
}

export function ExpenseContextsPage() {
  const query = useExpenseContexts()
  const invalidate = useInvalidateExpenseContexts()
  const { user } = useAuth()
  const toast = useToast()
  const { confirm, confirmDialog } = useConfirmDialog()
  const contexts = query.data?.contexts ?? []
  const activeContexts = contexts.filter((context) => !context.completed_at)
  const [showCompleted, setShowCompleted] = useState(false)
  const visibleSummaries = (query.data?.summaries ?? []).filter((summary) => Boolean(summary.context.completed_at) === showCompleted)

  const refresh = useCallback(async () => { await invalidate() }, [invalidate])

  if (query.isLoading) return <Skeleton className="h-72 w-full rounded-2xl" />

  return (
    <div className="flex flex-col gap-5">
      {query.isError ? <Alert variant="warning">Gider grupları yüklenemedi. Sayfayı yenilemeyi dene.</Alert> : null}
      <div className="flex w-fit flex-wrap gap-1 rounded-xl bg-raised p-1" role="group" aria-label="Gider grubu görünümü">
        {([false, true] as const).map((completed) => (
          <button key={String(completed)} type="button" aria-pressed={showCompleted === completed} onClick={() => setShowCompleted(completed)} className="min-h-11 rounded-lg px-3 text-sm font-semibold text-ink-muted hover:bg-muted aria-pressed:bg-accent aria-pressed:text-primary">
            {completed ? 'Tamamlanan gruplar' : 'Aktif gruplar'}
          </button>
        ))}
      </div>
      {visibleSummaries.length > 0 ? (
        <section className="grid gap-4 lg:grid-cols-2" aria-label={showCompleted ? 'Tamamlanan grupların geçmişi' : 'Aktif grupların özeti'}>
          {visibleSummaries.map((summary) => (
            <ContextSummaryCard
              key={summary.context.id}
              summary={summary}
              onDelete={async (id) => {
                const result = await deleteContextExpense(id)
                if (!result.ok) return toast.error('Silinemedi', result.error.message)
                await refresh()
              }}
            />
          ))}
        </section>
      ) : !query.isError ? (
        <p className="rounded-xl border border-line bg-raised p-4 text-sm text-ink-muted">
          {showCompleted ? 'Henüz tamamlanan grup yok.' : 'Henüz aktif gider grubu yok. Yeni bir grup ekleyebilir veya tamamlanan bir grubu yeniden açabilirsin.'}
        </p>
      ) : null}

      <section aria-labelledby="gider-grubu-islemleri" className="rounded-2xl border border-line bg-raised px-4 py-3 sm:px-5">
        <h2 id="gider-grubu-islemleri" className="mb-2 font-display font-bold">Grup işlemleri</h2>
        <div className="divide-y divide-line">
          {activeContexts.length > 0 && !showCompleted ? <>
            <DeferredDetails summary="Gider ekle" summaryClassName="min-h-11 cursor-pointer py-3 text-sm font-semibold text-primary">
              <ManualContextExpenseForm
                key={activeContexts.map((context) => context.id).join(':')}
                contexts={activeContexts}
                userId={user?.id}
                onChanged={async () => { await refresh(); toast.success('Gider eklendi.') }}
                onError={(message) => toast.error('Gider eklenemedi', message)}
              />
            </DeferredDetails>
            <FeatureDetails id="kart-iliskilendir" summary="Kart hareketi ilişkilendir" summaryClassName="min-h-11 cursor-pointer py-3 text-sm font-semibold text-primary">
              <ContextCardTagging
                contexts={contexts}
                onChanged={refresh}
                onError={(message) => toast.error('Harcama ilişkilendirilemedi', message)}
              />
            </FeatureDetails>
          </> : null}
          <DeferredDetails summary="Gider gruplarını yönet" defaultOpen={contexts.length === 0} summaryClassName="min-h-11 cursor-pointer py-3 text-sm font-semibold text-primary">
            <ContextManager
              contexts={contexts}
              userId={user?.id}
              onChanged={refresh}
              onError={(message) => toast.error('Kayıt değiştirilemedi', message)}
              confirm={confirm}
              showCompleted={showCompleted}
              onShowCompleted={setShowCompleted}
            />
          </DeferredDetails>
        </div>
      </section>
      {confirmDialog}
    </div>
  )
}

function ContextManager({ contexts, userId, onChanged, onError, confirm, showCompleted, onShowCompleted }: {
  contexts: ExpenseContext[]
  userId?: string
  onChanged: () => Promise<void>
  onError: (message: string) => void
  confirm: ReturnType<typeof useConfirmDialog>['confirm']
  showCompleted: boolean
  onShowCompleted: (value: boolean) => void
}) {
  const [kind, setKind] = useState<ExpenseContextKind>('pet')
  const [name, setName] = useState('')
  const [budget, setBudget] = useState('')
  const [startsOn, setStartsOn] = useState('')
  const [endsOn, setEndsOn] = useState('')
  const [saving, setSaving] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)
  const visibleContexts = contexts.filter((context) => Boolean(context.completed_at) === showCompleted)

  async function changeCompletion(context: ExpenseContext) {
    if (busyId) return
    setBusyId(context.id)
    try {
      const result = await setExpenseContextCompleted(context.id, !context.completed_at)
      if (!result.ok) return onError(result.error.message)
      await onChanged()
    } finally { setBusyId(null) }
  }

  async function add(event: React.FormEvent) {
    event.preventDefault()
    if (!userId || !name.trim() || saving) return
    setSaving(true)
    const parsedBudget = parseNumber(budget)
    const result = await insertExpenseContext({
      user_id: userId,
      kind,
      name: name.trim(),
      budget_amount: budget.trim() ? parsedBudget : null,
      starts_on: startsOn || null,
      ends_on: endsOn || null,
      sort_order: contexts.length,
      note: null,
      completed_at: null,
    })
    setSaving(false)
    if (!result.ok) return onError(result.error.message)
    setName(''); setBudget(''); setStartsOn(''); setEndsOn('')
    await onChanged()
  }

  async function remove(context: ExpenseContext) {
    const ok = await confirm({
      title: `${context.name} silinsin mi?`,
      description: 'Kart-dışı giderler silinir. Kart harcamaları kalır; yalnız gider grubu bağlantısı kaldırılır.',
      confirmLabel: 'Sil', variant: 'destructive',
    })
    if (!ok) return
    const result = await deleteExpenseContext(context.id)
    if (!result.ok) return onError(result.error.message)
    await onChanged()
  }

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base"><FolderKanban className="size-4 text-primary" /> Gider grupları</CardTitle>
        <p className="text-xs text-ink-muted">Evcil hayvan, gezi veya taşınma gibi bir konuya ait giderleri birlikte izle. Her gider kendi kategorisini korur.</p>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="flex gap-2" aria-label="Gider grubu durumu">
          <Button variant={!showCompleted ? 'default' : 'outline'} onClick={() => onShowCompleted(false)} aria-pressed={!showCompleted}>Aktif ({contexts.filter((context) => !context.completed_at).length})</Button>
          <Button variant={showCompleted ? 'default' : 'outline'} onClick={() => onShowCompleted(true)} aria-pressed={showCompleted}>Tamamlanan ({contexts.filter((context) => context.completed_at).length})</Button>
        </div>
        <p className="text-xs text-ink-muted">Tamamlanan grupların geçmişi korunur; yeni gider eklemek için grubu yeniden açabilirsin.</p>
        {visibleContexts.length ? (
          <ul className="grid gap-2 sm:grid-cols-2">
            {visibleContexts.map((context) => {
              const KindIcon = KIND_ICONS[context.kind] ?? FolderKanban
              return (
              <li key={context.id} className="flex min-w-0 items-center justify-between gap-2 rounded-xl border border-line-strong px-3 py-2">
                <div className="flex min-w-0 flex-1 items-center gap-2">
                  <KindIcon className="size-4 shrink-0 text-primary" />
                  <div className="min-w-0"><p className="break-words text-sm font-bold">{context.name}</p><p className="text-xs text-ink-muted">{contextKindLabel(context.kind)}</p></div>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <Button size="sm" variant="outline" disabled={busyId !== null} aria-label={`${context.name}: ${context.completed_at ? 'yeniden aç' : 'tamamla'}`} onClick={() => void changeCompletion(context)}>{context.completed_at ? 'Yeniden aç' : 'Tamamla'}</Button>
                  <Button size="icon-sm" variant="ghost" aria-label={`${context.name} gider grubunu sil`} onClick={() => void remove(context)}><Trash2 /></Button>
                </div>
              </li>
              )
            })}
          </ul>
        ) : <p className="rounded-xl border border-dashed border-line-strong p-4 text-center text-sm text-ink-muted">{showCompleted ? 'Tamamlanan gider grubu yok.' : 'Aktif gider grubu yok. Yeni bir grup ekleyebilir veya tamamlanan bir grubu yeniden açabilirsin.'}</p>}
        <form onSubmit={add} className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className="min-w-0 space-y-1 text-sm font-semibold">
            <span>Gider grubu türü</span>
            <Select
              value={kind}
              onChange={(event) => {
                const next = event.target.value as ExpenseContextKind
                setKind(next)
                // Süresiz tür (pet/sağlık/hobi/yan iş) tarih taşımaz — temizle.
                if (!contextKindTimeboxed(next)) { setStartsOn(''); setEndsOn('') }
              }}
            >
              {EXPENSE_CONTEXT_KINDS.map((entry) => (
                <option key={entry.kind} value={entry.kind}>{entry.label}</option>
              ))}
            </Select>
          </label>
          <label className="min-w-0 space-y-1 text-sm font-semibold">
            <span>Gider grubu adı</span>
            <Input value={name} onChange={(event) => setName(event.target.value)} placeholder={namePlaceholder(kind)} required />
          </label>
          <label className="min-w-0 space-y-1 text-sm font-semibold">
            <span>Bütçe (TL, isteğe bağlı)</span>
            <Input value={budget} onChange={(event) => setBudget(event.target.value)} inputMode="decimal" />
          </label>
          {contextKindTimeboxed(kind) ? (
            <>
              <label className="min-w-0 space-y-1 text-sm font-semibold">
                <span>Başlangıç tarihi (isteğe bağlı)</span>
                <Input type="date" value={startsOn} onChange={(event) => setStartsOn(event.target.value)} />
              </label>
              <label className="min-w-0 space-y-1 text-sm font-semibold">
                <span>Bitiş tarihi (isteğe bağlı)</span>
                <Input type="date" value={endsOn} onChange={(event) => setEndsOn(event.target.value)} />
              </label>
            </>
          ) : null}
          <Button type="submit" disabled={!name.trim() || saving}><Plus /> {saving ? 'Ekleniyor...' : 'Ekle'}</Button>
        </form>
        <p className="text-xs text-ink-muted">
          Bütçe ve tarihler isteğe bağlı. Bitişi boş bırakırsan gider grubu <strong className="font-semibold text-ink">süresiz</strong> sürer; evcil hayvan zaten süresizdir.
        </p>
      </CardContent>
    </Card>
  )
}

function ManualContextExpenseForm({ contexts, userId, onChanged, onError }: {
  contexts: ExpenseContext[]; userId?: string; onChanged: () => Promise<void>; onError: (message: string) => void
}) {
  const [contextId, setContextId] = useState(contexts[0]?.id ?? '')
  const active = contexts.find((context) => context.id === contextId) ?? contexts[0]
  const categories = contextCategories(active?.kind ?? 'pet')
  const [spentAt, setSpentAt] = useState(dateInputValue(new Date()))
  const [amount, setAmount] = useState('')
  const [category, setCategory] = useState<string>(categories[0])
  const [paymentMethod, setPaymentMethod] = useState<'nakit' | 'banka' | 'diger'>('nakit')
  const [description, setDescription] = useState('')
  const [saving, setSaving] = useState(false)

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    const parsedAmount = parseNumber(amount)
    if (!userId || !active || parsedAmount <= 0 || saving) return
    setSaving(true)
    const result = await insertContextExpense({ user_id: userId, context_id: active.id, spent_at: spentAt, amount: parsedAmount, category, payment_method: paymentMethod, description: description.trim(), note: null })
    setSaving(false)
    if (!result.ok) return onError(result.error.message)
    setAmount(''); setDescription(''); await onChanged()
  }

  return (
    <Card>
      <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-base"><Wallet className="size-4 text-primary" /> Kart-dışı gider ekle</CardTitle></CardHeader>
      <CardContent><form onSubmit={submit} className="grid gap-2 sm:grid-cols-2 lg:grid-cols-6">
        <Select value={active?.id ?? ''} onChange={(event) => { setContextId(event.target.value); const next = contexts.find((c) => c.id === event.target.value); setCategory(contextCategories(next?.kind ?? 'pet')[0]) }} aria-label="Gider grubu">
          {contexts.map((context) => <option key={context.id} value={context.id}>{context.name}</option>)}
        </Select>
        <Input type="date" value={spentAt} onChange={(event) => setSpentAt(event.target.value)} aria-label="Gider tarihi" />
        <Input value={amount} onChange={(event) => setAmount(event.target.value)} inputMode="decimal" placeholder="TL tutar" aria-label="Gider tutarı" required />
        <Select value={category} onChange={(event) => setCategory(event.target.value)} aria-label="Gider kategorisi">{categories.map((item) => <option key={item}>{item}</option>)}</Select>
        <Input value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Açıklama" aria-label="Gider açıklaması" />
        <div className="flex gap-2"><Select value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value as typeof paymentMethod)} aria-label="Ödeme yöntemi"><option value="nakit">Nakit</option><option value="banka">Banka</option><option value="diger">Diğer</option></Select><Button type="submit" aria-label="Gruba gider ekle" disabled={parseNumber(amount) <= 0 || saving}><Plus /></Button></div>
      </form></CardContent>
    </Card>
  )
}

function ContextCardTagging({ contexts, onChanged, onError }: { contexts: ExpenseContext[]; onChanged: () => Promise<void>; onError: (message: string) => void }) {
  const [params] = useSearchParams()
  const focusContext = contexts.find(context => context.id === params.get('context') && !context.completed_at)
  const { formatAmount: formatCurrency } = useBalancePrivacy()

  const [expenses, setExpenses] = useState<CardExpense[]>([])
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState<string | null>(null)
  const load = useCallback(async () => { const result = await fetchTaggableCardExpenses(100); if (result.ok) setExpenses(result.data); setLoading(false) }, [])
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load()
  }, [load])
  const [search, setSearch] = useState('')
  const [expanded, setExpanded] = useState(false)
  const matching = expenses.filter((expense) => normalizeSearchText(expense.description).includes(normalizeSearchText(search)))
  const visibleExpenses = expanded || search.trim() ? matching : matching.slice(0, 10)
  const names = useMemo(() => new Map(contexts.map((context) => [context.id, context.name])), [contexts])
  const activeContexts = contexts.filter((context) => !context.completed_at)

  async function assign(expense: CardExpense, contextId: string) {
    if (contextId && !activeContexts.some((context) => context.id === contextId)) return
    setBusyId(expense.id)
    const result = await setCardExpenseContext(expense.id, contextId || null)
    setBusyId(null)
    if (!result.ok) return onError(result.error.message)
    setExpenses((rows) => rows.map((row) => row.id === expense.id ? { ...row, context_id: contextId || null } : row))
    await onChanged()
  }

  return (
    <Card><CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-base"><CreditCard className="size-4 text-primary" /> Kart harcamasını gruba ekle</CardTitle><p className="text-xs text-ink-muted">Etiketleme kart borcunu değiştirmez. Henüz kesinleşmemiş provizyonlar da listelenir.</p></CardHeader><CardContent><label className="mb-3 block text-sm">Kart hareketi ara<Input className="mt-1" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="İşyeri veya açıklama" /></label>
        {matching.length > 10 && !search.trim() ? <button type="button" aria-expanded={expanded} onClick={() => setExpanded((value) => !value)} className="min-h-11 text-sm text-primary">{expanded ? 'İlk 10 hareketi göster' : `${matching.length} hareketin tümünü göster`}</button> : null}

      {loading ? <Skeleton className="h-24 rounded-xl" /> : (
        <ul className="flex flex-col divide-y divide-line">
          {visibleExpenses.map((expense) => (
            <li key={expense.id} className="flex min-w-0 flex-col gap-2 py-3 min-[560px]:flex-row min-[560px]:items-center min-[560px]:justify-between">
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                  <span className="min-w-0 break-words">{expense.description}</span>
                  {expense.status === 'provision' ? <Badge variant="outline" className="shrink-0">Provizyon</Badge> : null}
                </p>
                <p className="break-words text-xs leading-relaxed text-ink-muted">
                  {formatDate(expense.spent_at)} · {formatCurrency(expense.amount)}
                  {expense.context_id ? ` · ${names.get(expense.context_id) ?? 'Gider grubu'}` : ''}
                </p>
              </div>
              <Select className="w-full shrink-0 min-[560px]:w-40" value={expense.context_id ?? ''} disabled={busyId === expense.id} onChange={(event) => void assign(expense, event.target.value)} aria-label={`${expense.description} için gider grubu`}>
                <option value="">Grup seçilmedi</option>
                {expense.context_id && contexts.some((context) => context.id === expense.context_id && context.completed_at) ? <option value={expense.context_id} disabled>{names.get(expense.context_id)} (tamamlandı)</option> : null}
                {activeContexts.map((context) => <option key={context.id} value={context.id}>{context.name}</option>)}
              </Select>
              {focusContext && expense.context_id !== focusContext.id ? <Button size="sm" disabled={busyId !== null} onClick={() => void assign(expense, focusContext.id)}>{focusContext.name} grubuna ekle</Button> : null}
            </li>
          ))}
        </ul>
      )}
    </CardContent></Card>
  )
}

function ContextSummaryCard({ summary, onDelete }: { summary: ExpenseContextSummary; onDelete: (id: string) => Promise<void> }) {
  const { formatAmount: formatCurrency } = useBalancePrivacy()

  const { context, total, thisMonthTotal, remainingBudget, budgetUsedRatio, entries } = summary
  const usedWidth = `${Math.min(100, Math.max(0, (budgetUsedRatio ?? 0) * 100))}%`
  const KindIcon = KIND_ICONS[context.kind] ?? FolderKanban
  return (
    <Card><CardHeader className="pb-3"><div className="flex items-start justify-between gap-3"><div><CardTitle className="flex items-center gap-2 text-base"><KindIcon className="size-4 text-primary" />{context.name}</CardTitle>{context.completed_at ? <Badge variant="outline" className="mt-1">Tamamlandı · {formatDate(context.completed_at.slice(0, 10))}</Badge> : context.ends_on ? <p className="text-xs text-ink-muted">Bitiş {formatDate(context.ends_on)}</p> : <Badge variant="outline" className="mt-1">Süresiz</Badge>}</div><div className="text-right"><p className="font-bold tabular-nums">{formatCurrency(total)}</p><p className="text-xs text-ink-muted">Bu ay {formatCurrency(thisMonthTotal)}</p></div></div></CardHeader><CardContent className="flex flex-col gap-4">
      {!context.completed_at ? <div className="flex flex-wrap gap-x-4"><Link to={`/kartlar?section=kartlar&panel=manuel&context=${encodeURIComponent(context.id)}`} state={{ usageSource: 'expense-group' }} className="inline-flex min-h-11 items-center text-sm font-semibold text-primary">Harcama kaydet →</Link><Link to={`/odemeler/baglamlar?context=${encodeURIComponent(context.id)}#kart-iliskilendir`} className="inline-flex min-h-11 items-center text-sm font-semibold text-primary">Mevcut hareketi ilişkilendir →</Link></div> : null}
      {remainingBudget != null ? <div><div className="mb-1 flex justify-between text-xs"><span className="font-semibold">Bütçe burn-down</span><span className={remainingBudget < 0 ? 'text-destructive' : 'text-ink-muted'}>{remainingBudget < 0 ? `${formatCurrency(-remainingBudget)} aşıldı` : `${formatCurrency(remainingBudget)} kaldı`}</span></div><div className="h-2 overflow-hidden rounded-full bg-page"><div className={`h-full rounded-full ${remainingBudget < 0 ? 'bg-destructive' : 'bg-primary'}`} style={{ width: usedWidth }} /></div></div> : null}
      {entries.length ? <ul className="flex flex-col divide-y divide-line">{entries.slice(0, 10).map((entry) => <li key={entry.id} className="flex items-center justify-between gap-2 py-2"><div className="min-w-0"><p className="truncate text-sm font-medium">{entry.description}</p><p className="text-xs text-ink-muted">{formatDate(entry.spentAt)} · {entry.category}</p></div><div className="flex items-center gap-2"><Badge variant={entry.source === 'card' ? 'secondary' : 'outline'}>{entry.paymentLabel}</Badge><span className="text-sm font-semibold tabular-nums">{formatCurrency(entry.amount)}</span>{entry.source === 'manual' ? <Button size="icon-xs" variant="ghost" aria-label="Gideri sil" onClick={() => void onDelete(entry.id.replace(/^manual:/, ''))}><Trash2 /></Button> : null}</div></li>)}</ul> : <p className="text-sm text-ink-muted">Henüz gider yok.</p>}
    </CardContent></Card>
  )
}
