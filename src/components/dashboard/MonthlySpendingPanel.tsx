import { ArrowUpRight, ChevronDown, ChevronRight, ShoppingBag } from 'lucide-react'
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
import { BreakdownBar } from '../serit/BreakdownBar'
import { Select } from '../ui/input'
import { QueryError } from '../ui/query-error'

const COLORS = buildVizColorMap(expenseCategories, ['Diğer'])
type Category = { category: string; amount: number; rows: CategoryTransaction[] }

function SpendingCategories({ categories, total, month, cards }: { categories: Category[]; total: number; month: string; cards: Card[] }) {
  const { formatAmount, maskText, hidden } = useBalancePrivacy()
  const [showAll, setShowAll] = useState(false)
  const names = new Map(cards.map(card => [card.id, card.card_name]))
  const visible = showAll ? categories : categories.slice(0, 5)
  const showComposition = !hidden && total > 0 && categories.every(category => category.amount >= 0)

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-sm font-bold">Kategori dağılımı</h3>
        <span className="text-xs text-ink-muted">{categories.length} kategori</span>
      </div>
      {showComposition ? (
        <div className="mb-2" aria-hidden="true">
          <BreakdownBar
            segments={categories.filter(category => category.amount > 0).map(category => ({
              label: category.category,
              value: category.amount,
              tone: 'neutral',
              color: vizColor(COLORS, category.category),
            }))}
            showValues={false}
          />
        </div>
      ) : null}
      <div className="divide-y divide-line">
        {visible.map(category => {
          const share = total > 0 ? category.amount / total * 100 : 0
          return (
            <details key={category.category} className="group">
              <summary className="flex min-h-14 cursor-pointer list-none items-center gap-2 rounded-sm py-2 hover:text-primary focus-visible:outline-2 focus-visible:outline-primary sm:gap-3 [&::-webkit-details-marker]:hidden">
                <span className="size-2.5 shrink-0 rounded-full" style={{ background: vizColor(COLORS, category.category) }} aria-hidden="true" />
                <span className="min-w-0 flex-1 break-words text-sm font-semibold">{category.category}</span>
                <span className="min-w-0 text-right">
                  <span className="serit-num block [overflow-wrap:anywhere] text-sm font-semibold text-ink">{formatAmount(category.amount)}</span>
                  <span className="block text-xs text-ink-muted">{hidden ? '••••' : formatPercent(share)}</span>
                </span>
                <ChevronDown size={15} className="shrink-0 text-ink-muted transition-transform group-open:rotate-180" aria-hidden="true" />
              </summary>
              <ul className="mb-2 rounded-xl bg-page px-3">
                {category.rows.slice(0, 5).map(row => (
                  <li key={row.id} className="grid gap-1 border-b border-line py-3 text-xs last:border-0 sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-3">
                    <div className="min-w-0">
                      <p className="break-words font-medium">{maskText(row.description || 'Harcama')}</p>
                      <p className="mt-1 break-words text-ink-muted">{formatDate(row.date)} · {maskText(names.get(row.cardId) ?? 'Hesap / kart')}</p>
                    </div>
                    <span className="serit-num">{formatAmount(row.amount)}</span>
                  </li>
                ))}
              </ul>
              {category.rows.length > 5 ? (
                <Link to={`/analiz?spendingMonth=${month}#kategori-analizi`} className="mb-2 inline-flex min-h-11 items-center text-xs font-semibold text-primary">
                  {category.rows.length} işlemin tümünü analizde gör<ChevronRight size={14} aria-hidden="true" />
                </Link>
              ) : null}
            </details>
          )
        })}
      </div>
      {categories.length > 5 ? (
        <button type="button" onClick={() => setShowAll(value => !value)} aria-expanded={showAll} className="min-h-11 text-sm font-semibold text-primary hover:underline">
          {showAll ? 'Kategorileri daralt' : `Diğer ${categories.length - 5} kategoriyi göster`}
        </button>
      ) : null}
    </div>
  )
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
  const verified = !unavailable && !query.isError && !query.isPending
  const analysisLink = `/analiz?spendingMonth=${month}#kategori-analizi`

  return (
    <section aria-label="Aylık harcama özeti" className="min-w-0 overflow-hidden rounded-2xl border border-line-strong bg-raised">
      <div className="border-b border-line bg-primary/5 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary"><ShoppingBag size={17} aria-hidden="true" /></span>
            <h2 className="font-display text-base font-extrabold tracking-tight sm:text-lg">Aylık harcamalarım</h2>
          </div>
          <Select aria-label="Harcama ayı" value={month} onChange={event => setSelectedMonth(event.target.value)} className="h-11 w-auto max-w-full px-2.5 text-xs">
            {!months.includes(month) ? <option value={month}>{categoryMonthLabel(month)}</option> : null}
            {months.map(key => <option key={key} value={key}>{categoryMonthLabel(key)}</option>)}
          </Select>
        </div>

        <p className="mt-4 text-sm font-medium text-ink-muted">{month === currentMonth ? 'Bu ayki kayıtlı harcamam' : 'Ayın kayıtlı harcaması'}</p>
        <div aria-live="polite" aria-busy={query.isPending}>
          <p className={`mt-1.5 font-display font-extrabold tracking-[-0.06em] [overflow-wrap:anywhere] ${verified ? 'text-[clamp(2rem,4vw,3.5rem)] tabular-nums leading-[1.1]' : 'text-2xl leading-tight'}`}>
            {unavailable || query.isError ? 'Doğrulanamadı' : query.isPending ? 'Yükleniyor…' : formatAmount(model?.total)}
          </p>
          {verified ? <p className="mt-2 text-xs text-ink-muted">{transactions} kesinleşmiş işlem · Banka hesapları ve kredi kartları</p> : null}
        </div>
        <Link to="/#aylik-faturalar" className="mt-2 inline-flex min-h-11 items-center gap-1.5 text-xs font-bold text-primary @min-[50rem]/ozet:hidden">
          Fatura ve aboneliklerime git<ChevronDown size={14} aria-hidden="true" />
        </Link>
      </div>

      <div className="p-4 sm:px-6 sm:pb-4 sm:pt-5">
        {unavailable ? (
          <p role="status" className="text-sm text-warning">Hesap ve kart bilgileri güncel değil; aylık toplam doğrulanamıyor.</p>
        ) : query.isError ? (
          <QueryError title="Harcama geçmişi yüklenemedi" message="Aylık toplam ve kategori dağılımı doğrulanamıyor." onRetry={() => void query.refetch()} retrying={query.isFetching} />
        ) : query.isPending ? (
          <p role="status" className="text-sm text-ink-muted">Harcama ayrıntıları yükleniyor…</p>
        ) : model?.categories.length ? (
          <SpendingCategories key={month} categories={model.categories} total={model.total} cards={cards} month={month} />
        ) : (
          <div className="py-2">
            <p className="text-sm font-semibold">Bu ay için kesinleşmiş harcama kaydı yok.</p>
            <p className="mt-1 text-xs leading-relaxed text-ink-muted">Provizyondaki işlemler kesinleşince burada görünür.</p>
          </div>
        )}
        <div className="mt-3 flex flex-wrap items-start justify-between gap-x-4 border-t border-line pt-1">
          <details className="min-w-0 grow basis-40 text-xs text-ink-muted">
            <summary className="min-h-11 cursor-pointer py-3.5 font-semibold">Bu toplama neler dahil?</summary>
            <p className="pb-3 leading-relaxed">Uygulamaya kaydedilen, kesinleşmiş banka hesabı ve kredi kartı harcamaları işlem ayına göre sayılır. Taksitli alışverişin tamamı alışveriş ayında yer alır. Provizyonlar, gelecek taksitler ve kart borcu ödemeleri eklenmez. Fatura planları ayrıca toplanmaz; harcama kaydı varsa kategori toplamında yer alır.</p>
          </details>
          <Link to={analysisLink} className="inline-flex min-h-11 shrink-0 items-center gap-1.5 text-xs font-bold text-primary">Ayrıntılı analiz<ArrowUpRight size={15} aria-hidden="true" /></Link>
        </div>
      </div>
    </section>
  )
}
