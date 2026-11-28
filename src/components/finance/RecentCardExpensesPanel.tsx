import { Ban, Layers, Pencil } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { cancelCardExpense, fetchRecentCardExpenses, updateCardExpense } from '../../data/repositories/cardsRepo'
import { useBalancePrivacy } from '../../hooks/useBalancePrivacy'
import type { Card, CardExpense } from '../../types/database'
import { installmentChoicesWith } from '../../utils/cardInstallmentCalendar'
import { expenseCategories } from '../../utils/categories'
import { dateInputValue, formatDate } from '../../utils/date'
import { parseNumber } from '../../utils/formatCurrency'
import { SimpleModal } from '../SimpleModal'
import { Alert } from '../ui/alert'
import { Button } from '../ui/button'
import { Card as SurfaceCard, CardContent, CardHeader, CardTitle } from '../ui/card'
import { Input } from '../ui/input'
import { RowMenu } from '../CrudPage'
import { Badge } from '../ui/badge'
import { MoneyInput } from './MoneyInput'
import { HelpTooltip, type HelpTooltipContent } from '../ui/help-tooltip'
import { useConfirmDialog } from '../ui/use-confirm-dialog'
import { Link } from 'react-router'

/**
 * BM-6: "Dün yanlış girdim, sileyim" senaryosunun doğrudan karşılığı. İptal
 * daha önce yalnız import/Veri Sağlığı ekranlarından dolaylı bulunuyordu; bu
 * panel son kesinleşmiş kart hareketlerini listeler ve append-only iptali
 * (cancel_card_expense) tek yerden sunar. Ekstreye kesilmiş / erken ödemeyle
 * kapatılmış satırlar tarihsel kanıttır — buton kapalı kalır (RPC de reddeder).
 * İptal edilen bir import/SMS satırı gerekirse aynı kaynaktan yeniden içe
 * aktarılarak geri getirilebilir (iptal, kaynak-olay kimliğini rezerve etmez).
 */

const recentExpensesHelp = {
  calculation: 'Son 20 kesinleşmiş kart hareketi (peşin ve taksit parent kayıtları).',
  importance: 'Yanlış girilen hareket buradan append-only iptal edilir; taksiti kaçırılmış hareket sonradan taksitlendirilir.',
  source: 'Kart harcamaları. Ekstreye kesilmiş veya erken ödemeyle kapatılmış satırlar değiştirilemez.',
} satisfies HelpTooltipContent

type RecentCardExpensesPanelProps = {
  cards: Card[]
  cardId?: string
  reload: () => Promise<void>
  setError: (message: string) => void
  /** Değişince liste yeniden çekilir; hızlı harcama formu kayıt sonrası artırır (UX turu B2). */
  refreshKey?: number
}

type ExpenseDraft = {
  expense: CardExpense
  amount: string
  description: string
  spentAt: string
  category: string
}

function lockReason(expense: CardExpense) {
  if (expense.statement_archive_id) return 'Ekstreye kesilmiş hareket iptal edilemez; düzeltme/uzlaştırma akışını kullan.'
  if (expense.current_settlement_id) return 'Erken ödemeyle kapatılmış hareket tarihsel kanıttır; iptal edilemez.'
  return null
}

export function RecentCardExpensesPanel({ cards, reload, setError, refreshKey = 0, cardId }: RecentCardExpensesPanelProps) {
  const { formatAmount } = useBalancePrivacy()
  const { confirm, confirmDialog } = useConfirmDialog()
  const [expenses, setExpenses] = useState<CardExpense[]>([])
  const [loading, setLoading] = useState(true)
  const [cancellingId, setCancellingId] = useState<string | null>(null)
  const [draft, setDraft] = useState<ExpenseDraft | null>(null)
  const [savingDraft, setSavingDraft] = useState(false)
  const [draftError, setDraftError] = useState('')
  const [splittingId, setSplittingId] = useState<string | null>(null)
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null)
  const [splitCount, setSplitCount] = useState(3)
  const [savingSplitId, setSavingSplitId] = useState<string | null>(null)

  const cardsById = useMemo(() => new Map(cards.map((card) => [card.id, card])), [cards])

  const load = useCallback(async () => {
    const result = await fetchRecentCardExpenses(20, cardId)
    if (!result.ok) {
      setExpenses([])
      setError(result.error.message ?? 'Son hareketler yüklenemedi.')
      setLoading(false)
      return
    }
    setExpenses(result.data)
    setLoading(false)
  }, [setError, cardId])

  useEffect(() => {
    // refreshKey bağımlılığı bilinçli: form kaydı sonrası yeniden çek.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load()
  }, [load, refreshKey])

  function openEdit(expense: CardExpense) {
    setDraftError('')
    setDraft({
      expense,
      amount: String(expense.amount),
      description: expense.description,
      spentAt: expense.spent_at,
      category: expense.category,
    })
  }

  /**
   * Düzenleme = update_card_expense RPC'si (borç/kova etkisini kendisi tersleyip
   * yeniden uygular; ekstreye kesilmiş satırı reddeder). Eskiden menüde yalnız
   * "Taksitlendir / İptal et" vardı; yanlış tutar için iptal + yeniden giriş
   * gerekiyordu (UX turu B7).
   */
  async function handleSaveDraft(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!draft) return
    const amount = parseNumber(draft.amount)
    const description = draft.description.trim()
    if (amount <= 0) {
      setDraftError('Tutar 0’dan büyük olmalı.')
      return
    }
    if (!description) {
      setDraftError('Açıklama zorunlu.')
      return
    }
    if (!draft.spentAt) {
      setDraftError('Tarih seç.')
      return
    }

    setSavingDraft(true)
    setDraftError('')
    const result = await updateCardExpense({
      expenseId: draft.expense.id,
      amount,
      description,
      spentAt: draft.spentAt,
      installmentCount: draft.expense.installment_count,
      category: draft.category,
      note: draft.expense.note,
    })
    setSavingDraft(false)

    if (!result.ok) {
      setDraftError(result.error.message ?? 'Hareket güncellenemedi.')
      return
    }

    setDraft(null)
    await Promise.all([load(), reload()])
  }

  async function handleCancel(expense: CardExpense) {
    // BM-6(d): planlı ödemeden doğan kayıtta iptal, ödemeyi geri AÇMAZ —
    // kullanıcı bunu bilerek onaylamalı (denetim İptal-B4).
    const paymentLinked = expense.source === 'payment_auto'
      || (expense.note ?? '').startsWith('Odeme kaydindan import ile olusturuldu.')

    const confirmed = await confirm({
      title: 'Hareketi iptal et',
      description: paymentLinked
        ? 'Bu kayıt bir planlı ödemeden oluşturuldu. İptal yalnız kart tarafını tersler; planlı ödeme "ödendi" olarak KALIR — gerekirse Ödemeler sayfasından kontrol et.'
        : 'Hareket append-only iptal edilir: borç ve kovalar terslenir, kayıt geçmişte "iptal" olarak kalır. Import/SMS kaydıysa aynı kaynaktan yeniden içe aktarılarak geri getirilebilir.',
      confirmLabel: 'İptal et',
      variant: 'destructive',
    })
    if (!confirmed) return

    setCancellingId(expense.id)
    setError('')
    const result = await cancelCardExpense(expense.id)
    setCancellingId(null)

    if (!result.ok) {
      setError(result.error.message ?? 'Hareket iptal edilemedi.')
      return
    }

    await Promise.all([load(), reload()])
  }

  /**
   * SMS provizyonu her zaman tek çekim doğar (banka taksiti SMS'te yazmaz) ve
   * 7 günde otomatik kesinleşir. Taksit seçmeyi kaçırdıysan hareket "tek çekim"
   * olarak kalıyordu; taksitli harcama paneli de yalnız installment_count > 1
   * satırları listelediği için düzeltilemiyordu. Bu aksiyon o kapıyı açar:
   * update_card_expense eski etkiyi tersleyip planı yeniden kurar. Ekstreye
   * kesilmiş satır burada da kilitlidir (RPC de reddeder).
   */
  async function handleSplit(expense: CardExpense) {
    setSavingSplitId(expense.id)
    setError('')

    const result = await updateCardExpense({
      expenseId: expense.id,
      amount: expense.amount,
      description: expense.description,
      spentAt: expense.spent_at,
      installmentCount: splitCount,
      category: expense.category,
      note: expense.note,
    })

    setSavingSplitId(null)

    if (!result.ok) {
      setError(result.error.message ?? 'Hareket taksitlendirilemedi.')
      return
    }

    setSplittingId(null)
    await Promise.all([load(), reload()])
  }

  if (loading || expenses.length === 0) return null

  return (
    <SurfaceCard className="border-line-strong">
      <CardHeader className="pb-0">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <CardTitle className="inline-flex items-center gap-1.5 text-base">
              Son kart hareketleri
              <HelpTooltip title="Son kart hareketleri" content={recentExpensesHelp} />
            </CardTitle>
          </div>
          <Badge variant="secondary">{expenses.length}</Badge>
        </div>
      </CardHeader>
      <CardContent className="pt-2 [&>*+*]:border-t [&>*+*]:border-line">
        {expenses.map((expense) => {
          const card = cardsById.get(expense.card_id)
          const locked = lockReason(expense)
          const canSplit = card?.card_type === 'kredi_karti' && expense.installment_count === 1 && !locked
          const splitOpen = splittingId === expense.id
          return (
            <div key={expense.id} className="py-2.5 text-sm">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2 sm:flex-nowrap">
                <div className="min-w-0 flex-1 basis-full sm:basis-auto">
                  <p className="truncate font-semibold text-ink">{expense.description}</p>
                  <p className="text-xs text-ink-muted">
                    {card ? `${card.bank_name} · ${card.card_name}` : 'Kart'} · {formatDate(expense.spent_at)}
                    {expense.installment_count > 1 ? ` · ${expense.installment_count} taksit` : ''}
                  </p>
                </div>
                <span className="serit-num shrink-0 font-semibold text-ink">{formatAmount(expense.amount)}</span>
                <RowMenu
                  label={`${expense.description} işlemleri`}
                  open={menuOpenId === expense.id}
                  onToggle={() => setMenuOpenId(menuOpenId === expense.id ? null : expense.id)}
                  onClose={() => setMenuOpenId(null)}
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpenId(null)
                      openEdit(expense)
                    }}
                    disabled={Boolean(locked) || expense.status !== 'posted' || cancellingId === expense.id}
                    title={locked ?? 'Tutar, tarih, açıklama veya kategoriyi düzelt'}
                    className="flex w-full items-center gap-2 px-3 py-2 text-sm text-ink transition hover:bg-black/[.03] dark:hover:bg-white/[.04] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Pencil size={14} />
                    Düzenle
                  </button>
                  {canSplit ? (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpenId(null)
                        setSplitCount(3)
                        setSplittingId(splitOpen ? null : expense.id)
                      }}
                      disabled={cancellingId === expense.id || savingSplitId === expense.id}
                      title="Tek çekim görünen hareketi taksitli plana çevir"
                      className="flex w-full items-center gap-2 px-3 py-2 text-sm text-ink transition hover:bg-black/[.03] dark:hover:bg-white/[.04] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Layers size={14} />
                      Taksitlendir
                    </button>
                  ) : null}
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpenId(null)
                      void handleCancel(expense)
                    }}
                    disabled={Boolean(locked) || cancellingId === expense.id}
                    title={locked ?? 'Hareketi append-only iptal et'}
                    className="flex w-full items-center gap-2 px-3 py-2 text-sm text-destructive transition hover:bg-destructive/10 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Ban size={14} />
                    İptal et
                  </button>
                </RowMenu>
              </div>
              <Link className="inline-flex min-h-11 items-center text-xs font-semibold text-primary" to={`/kartlar?tracking=1&story=${encodeURIComponent(expense.id)}#islem-takibi`}>İşlem hikâyesi / iade takibi →</Link>

              {splitOpen ? (
                <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-line pt-2">
                  <label className="flex items-center gap-1.5 text-xs font-medium text-ink-muted">
                    Taksit sayısı
                    <select
                      value={splitCount}
                      onChange={(event) => setSplitCount(Number(event.target.value))}
                      disabled={savingSplitId === expense.id}
                      className="rounded-lg border border-line-strong bg-raised px-2 py-1 text-xs font-semibold tabular-nums text-ink disabled:opacity-60"
                    >
                      {installmentChoicesWith(2)
                        .filter((count) => count > 1)
                        .map((count) => (
                          <option key={count} value={count}>{count} taksit</option>
                        ))}
                    </select>
                  </label>
                  <span className="text-xs text-ink-muted tabular-nums">
                    {splitCount} × {formatAmount(expense.amount / splitCount)}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleSplit(expense)}
                    disabled={savingSplitId === expense.id}
                    className="ml-auto inline-flex items-center rounded-lg bg-success px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-success/90 disabled:opacity-60"
                  >
                    {savingSplitId === expense.id ? 'Kaydediliyor...' : 'Planı kur'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSplittingId(null)}
                    disabled={savingSplitId === expense.id}
                    className="inline-flex items-center rounded-lg border border-line-strong bg-raised px-3 py-1.5 text-xs font-semibold text-ink transition hover:bg-black/[.03] dark:hover:bg-white/[.04] disabled:opacity-60"
                  >
                    Vazgeç
                  </button>
                </div>
              ) : null}
            </div>
          )
        })}
      </CardContent>
      {confirmDialog}
      <SimpleModal busy={savingDraft} title="Hareketi düzenle" open={draft != null} onClose={() => (savingDraft ? null : setDraft(null))}>
        {draft ? (
          <form onSubmit={handleSaveDraft} className="flex flex-col gap-4">
            <p className="text-xs text-ink-muted">
              {cardsById.get(draft.expense.card_id)?.card_name ?? 'Kart'} · {formatDate(draft.expense.spent_at)} · {formatAmount(draft.expense.amount)}
              {draft.expense.installment_count > 1 ? ` · ${draft.expense.installment_count} taksit (plan yeniden kurulur)` : ''}
            </p>
            <label className="block text-sm font-semibold text-ink">
              Açıklama
              <Input value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} className="mt-1" required />
            </label>
            <MoneyInput label={draft.expense.installment_count > 1 ? 'Toplam tutar' : 'Tutar'} value={draft.amount} onValueChange={(value) => setDraft({ ...draft, amount: value })} required />
            <label className="block text-sm font-semibold text-ink">
              Tarih
              <input
                type="date"
                value={draft.spentAt}
                max={dateInputValue(new Date())}
                onChange={(event) => setDraft({ ...draft, spentAt: event.target.value })}
                className="mt-1 min-h-11 w-full rounded-lg border border-line-strong bg-raised px-3 text-sm tabular-nums text-ink"
              />
            </label>
            <label className="block text-sm font-semibold text-ink">
              Kategori
              <select
                value={draft.category}
                onChange={(event) => setDraft({ ...draft, category: event.target.value })}
                className="mt-1 min-h-11 w-full rounded-lg border border-line-strong bg-raised px-3 text-sm text-ink"
              >
                {expenseCategories.map((category) => (
                  <option key={category} value={category}>{category}</option>
                ))}
              </select>
            </label>
            {draftError ? <Alert variant="destructive">{draftError}</Alert> : null}
            <div className="grid grid-cols-2 gap-2">
              <Button type="button" variant="outline" onClick={() => setDraft(null)} disabled={savingDraft}>Vazgeç</Button>
              <Button type="submit" disabled={savingDraft}>{savingDraft ? 'Kaydediliyor…' : 'Kaydet'}</Button>
            </div>
          </form>
        ) : null}
      </SimpleModal>
    </SurfaceCard>
  )
}
