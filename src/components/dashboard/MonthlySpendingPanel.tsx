import { ArrowDownLeft, ChevronDown, ChevronRight, ShoppingBag } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { useCategorySpendingHistory } from '../../app/useCategorySpendingHistory'
import { useBalancePrivacy } from '../../hooks/useBalancePrivacy'
import type { Card } from '../../types/database'
import { buildCategorySpending, categoryMonthLabel, categoryPeriodOptions, type CategoryTransaction } from '../../utils/categorySpending'
import { expenseCategories } from '../../utils/categories'
import { dateInputValue, formatDate } from '../../utils/date'
import { formatPercent } from '../../utils/formatCurrency'
import { buildVizColorMap, vizColor } from '../charts/vizPalette'
import { QueryError } from '../ui/query-error'

const COLORS = buildVizColorMap(expenseCategories, ['Diğer'])
type Category = { category: string; amount: number; rows: CategoryTransaction[] }

function SpendingCategories({ categories, total, month, cards }: { categories: Category[]; total: number; month: string; cards: Card[] }) {
  const { formatAmount, maskText, hidden } = useBalancePrivacy()
  const [showAll, setShowAll] = useState(false)
  const names = new Map(cards.map(card => [card.id, card.card_name]))
  const visible = showAll ? categories : categories.slice(0, 5)
  return <div>
    <div className="mb-1 mt-6 flex flex-wrap items-center justify-between gap-2"><h3 className="text-sm font-semibold">Nereye harcadım?</h3><span className="text-xs text-ink-muted">{categories.length} kategori · Ayrıntı için dokun</span></div>
    <div className="divide-y divide-line">
      {visible.map(category => {
        const share = total > 0 ? category.amount / total * 100 : 0
        return <details key={category.category} className="group">
          <summary className="flex min-h-16 cursor-pointer list-none items-center gap-3 py-3 [&::-webkit-details-marker]:hidden">
            <span className="h-8 w-1 shrink-0 rounded-full" style={{ background: vizColor(COLORS, category.category) }} aria-hidden="true" />
            <span className="min-w-0 flex-1"><span className="block break-words text-sm font-semibold">{category.category}</span>{!hidden ? <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-track" aria-hidden="true"><span className="block h-full rounded-full" style={{ width: `${Math.max(0, Math.min(100, share))}%`, background: vizColor(COLORS, category.category) }} /></span> : null}</span>
            <span className="min-w-0 text-right"><span className="serit-num block break-words text-sm font-semibold">{formatAmount(category.amount)}</span><span className="mt-1 block text-xs text-ink-muted">{hidden ? '••••' : formatPercent(share)}</span></span>
            <ChevronDown size={15} className="shrink-0 text-ink-muted transition-transform group-open:rotate-180" aria-hidden="true" />
          </summary>
          <ul className="mb-2 rounded-2xl bg-page px-3">
            {category.rows.slice(0, 5).map(row => <li key={row.id} className="grid gap-1 border-b border-line py-3 text-xs last:border-0 sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-3"><div className="min-w-0"><p className="break-words font-medium">{maskText(row.description || 'Harcama')}</p><p className="mt-1 break-words text-ink-muted">{formatDate(row.date)} · {maskText(names.get(row.cardId) ?? 'Hesap / kart')}</p></div><span className="serit-num">{formatAmount(row.amount)}</span></li>)}
          </ul>
          {category.rows.length > 5 ? <Link to={`/analiz?spendingMonth=${month}#kategori-analizi`} className="mb-2 inline-flex min-h-11 items-center text-xs font-semibold text-primary">{category.rows.length} işlemin tümünü analizde gör<ChevronRight size={14} aria-hidden="true" /></Link> : null}
        </details>
      })}
    </div>
    {categories.length > 5 ? <button type="button" onClick={() => setShowAll(value => !value)} aria-expanded={showAll} className="min-h-11 text-sm font-semibold text-primary">{showAll ? 'Kategorileri daralt' : `Diğer ${categories.length - 5} kategoriyi göster`}</button> : null}
  </div>
}

export function MonthlySpendingPanel({ cards, today, unavailable }: { cards: Card[]; today: Date; unavailable: boolean }) {
  const query = useCategorySpendingHistory()
  const { formatAmount } = useBalancePrivacy()
  const [selectedMonth, setSelectedMonth] = useState<string | null>(null)
  const currentMonth = dateInputValue(today).slice(0, 7)
  const month = selectedMonth ?? currentMonth
  const model = useMemo(() => query.data ? buildCategorySpending(cards, query.data, { mode: 'calendar', cardId: 'all', period: month }, today) : null, [cards, query.data, month, today])
  const months = useMemo(() => query.data ? categoryPeriodOptions(query.data, { mode: 'calendar', cardId: 'all' }, today) : [currentMonth], [query.data, today, currentMonth])
  const transactions = model?.categories.reduce((count, category) => count + category.rows.length, 0) ?? 0
  return <section aria-label="Aylık harcama özeti" className="min-w-0 overflow-hidden rounded-3xl border border-primary/20 bg-raised">
    <div className="bg-primary/5 px-5 pb-5 pt-5 sm:px-6 sm:pt-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-primary"><ShoppingBag size={18} aria-hidden="true" /><h2>Aylık harcamalarım</h2></div>
        <label className="flex min-h-11 min-w-0 items-center gap-2 rounded-xl border border-line-strong bg-raised px-3 text-xs"><span className="sr-only">Harcama ayı</span><select value={month} onChange={event => setSelectedMonth(event.target.value)} className="min-h-11 min-w-0 max-w-full bg-transparent font-semibold text-ink focus-visible:outline-2 focus-visible:outline-primary">{!months.includes(month) ? <option value={month}>{categoryMonthLabel(month)}</option> : null}{months.map(key => <option key={key} value={key}>{categoryMonthLabel(key)}</option>)}</select></label>
      </div>
      <p className="mt-4 text-sm text-ink-muted">{month === currentMonth ? 'Bu ayki kayıtlı harcamam' : 'Ayın kayıtlı harcaması'}</p>
      <div aria-live="polite" aria-busy={query.isPending}>
        <p className="serit-num mt-2 break-words text-[32px] font-semibold tracking-[-0.045em] min-[400px]:text-[40px] lg:text-[48px]">{query.isError || unavailable ? 'Doğrulanamadı' : query.isPending ? 'Yükleniyor…' : formatAmount(model?.total)}</p>
        {!query.isPending && !query.isError && !unavailable ? <p className="mt-2 flex items-center gap-1.5 text-xs text-ink-muted"><ArrowDownLeft size={14} aria-hidden="true" />{transactions} kesinleşmiş işlem · Banka hesapları ve kredi kartları</p> : null}
      </div>
      <Link to="/#aylik-faturalar" className="mt-2 inline-flex min-h-11 items-center gap-1 text-xs font-semibold text-primary xl:hidden">Fatura ve aboneliklerime git<ChevronDown size={14} aria-hidden="true" /></Link>
    </div>
    <div className="px-5 pb-5 sm:px-6 sm:pb-6">
      {unavailable ? <p role="status" className="mt-5 text-sm text-warning">Hesap ve kart bilgileri güncel değil; aylık toplam doğrulanamıyor.</p> : query.isError ? <div className="pt-5"><QueryError title="Harcama geçmişi yüklenemedi" message="Aylık toplam ve kategori dağılımı doğrulanamıyor." onRetry={() => void query.refetch()} retrying={query.isFetching} /></div> : query.isPending ? <p role="status" className="py-6 text-sm text-ink-muted">Harcama ayrıntıları yükleniyor…</p> : model?.categories.length ? <SpendingCategories key={month} categories={model.categories} total={model.total} cards={cards} month={month} /> : <div className="py-6"><p className="text-sm font-semibold">Bu ay için kesinleşmiş harcama kaydı yok.</p><p className="mt-1 text-xs leading-relaxed text-ink-muted">Provizyondaki işlemler kesinleşince burada görünür.</p></div>}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-3 border-t border-line pt-3"><span className="text-xs text-ink-muted">İşlem tarihine göre · Takvim ayı</span><Link to={`/analiz?spendingMonth=${month}#kategori-analizi`} className="inline-flex min-h-11 items-center gap-1 text-xs font-semibold text-primary">Ayrıntılı analiz<ChevronRight size={15} aria-hidden="true" /></Link></div>
      <details className="text-xs text-ink-muted"><summary className="min-h-11 cursor-pointer py-3 font-medium">Bu toplama neler dahil?</summary><p className="pb-3 leading-relaxed">Uygulamaya kaydedilen, kesinleşmiş banka hesabı ve kredi kartı harcamaları işlem ayına göre sayılır. Taksitli alışverişin tamamı alışveriş ayında yer alır. Provizyonlar, gelecek taksitler ve kart borcu ödemeleri eklenmez. Fatura planları ayrıca toplanmaz; harcama kaydı varsa kategori toplamında yer alır.</p></details>
    </div>
  </section>
}
