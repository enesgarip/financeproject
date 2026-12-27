import {
  Banknote,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  HandCoins,
  Landmark,
  ListChecks,
  WalletCards,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { HelpTooltip, type HelpTooltipContent } from '../ui/help-tooltip'
import { useBalancePrivacy } from '../../hooks/useBalancePrivacy'
import { cn } from '../../lib/utils'
import { addDays, dateInputValue, daysUntil, formatDate, isDateInMonth, startOfMonth } from '../../utils/date'
import { formatCompactCurrency, formatPlannedAmount } from '../../utils/formatCurrency'
import { sumTL } from '../../utils/money'
import {
  buildFinanceObligationsForMonth,
  groupFinanceObligationsByDate,
  summarizeFinanceObligations,
  type FinanceObligation,
  type FinanceObligationsInput,
} from '../../utils/obligations'
import { Badge } from '../ui/badge'
import { Button } from '../ui/button'
import { Card, CardContent, CardHeader } from '../ui/card'
import { Skeleton } from '../ui/skeleton'

type ObligationsCalendarProps = {
  data: FinanceObligationsInput
  loading?: boolean
  onPayObligation?: (obligation: FinanceObligation) => void
  onMonthChange?: (month: Date) => void
}

const WEEK_DAYS = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz']
const MONTH_LABEL = new Intl.DateTimeFormat('tr-TR', { month: 'long', year: 'numeric' })

function addCalendarMonths(value: Date, months: number) {
  return new Date(value.getFullYear(), value.getMonth() + months, 1)
}

function buildCalendarCells(month: Date) {
  const firstDay = startOfMonth(month)
  const mondayOffset = (firstDay.getDay() + 6) % 7
  const firstCell = addDays(firstDay, -mondayOffset)

  return Array.from({ length: 42 }, (_, index) => {
    const date = addDays(firstCell, index)
    return {
      date,
      key: dateInputValue(date),
      inCurrentMonth: isDateInMonth(date, month),
    }
  })
}

function obligationKindLabel(item: FinanceObligation) {
  if (item.kind === 'salary') return 'Maaş'
  if (item.kind === 'payment') return 'Planlı'
  if (item.kind === 'card_statement') return 'Ekstre'
  if (item.kind === 'card_debt') return 'Kart'
  if (item.kind === 'card_installment') return 'Taksit'
  if (item.kind === 'loan_installment') return 'Kredi'
  if (item.kind === 'legacy_loan_installment') return 'Kredi'
  if (item.kind === 'personal_receivable') return 'Tahsilat'
  return 'Borç'
}

function obligationActionLabel(item: FinanceObligation) {
  if (item.kind === 'payment' && item.settlement === 'credit_card' && !item.action) return 'Otomatik takip'
  if (item.action === 'collect_debt') return 'Tahsilat kaydet'
  if (item.action) return 'Ödeme kaydet'
  return 'Bilgi'
}

function obligationBadgeVariant(item: FinanceObligation): 'default' | 'destructive' | 'success' | 'warning' | 'info' | 'secondary' {
  if (item.direction === 'inflow') return 'success'
  if (!item.settled && (daysUntil(item.date) ?? 0) < 0) return 'destructive'
  if (item.kind === 'card_installment' || item.kind === 'legacy_loan_installment') return 'secondary'
  if (item.kind === 'loan_installment') return 'info'
  return 'default'
}

const OBLIGATION_ICONS = {
  payment: WalletCards,
  card_statement: CreditCard,
  card_debt: CreditCard,
  card_installment: CreditCard,
  loan_installment: Landmark,
  legacy_loan_installment: Landmark,
  personal_debt: HandCoins,
  personal_receivable: HandCoins,
  salary: Banknote,
} as const

function dayTotals(items: FinanceObligation[]) {
  const cashImpact = (item: FinanceObligation) => item.cashImpactAmount ?? item.amount
  const live = items.filter((item) => !item.settled)

  return {
    outflow: sumTL(live.filter((item) => item.direction === 'outflow').map(cashImpact)),
    inflow: sumTL(live.filter((item) => item.direction === 'inflow').map(cashImpact)),
    cardSettled: sumTL(live.filter((item) => item.settlement === 'credit_card').map((item) => item.amount)),
    /** Bu gün ÖDENMİŞ kalemler (B10): hücrede soluk "✓" satırı. */
    paid: sumTL(items.filter((item) => item.settled).map((item) => item.amount)),
  }
}

/** Ortak kısa TL biçimi — eksen etiketiyle aynı eşikleri kullanır. */
const formatCalendarCellAmount = (amount: number) => formatCompactCurrency(amount).replace('₺', '').replace('K', 'b').replace('M', 'm')

type CalendarCellLine = { compact: string; full: string; tone: 'outflow' | 'inflow' | 'card' | 'paid' }

/**
 * Hücre satırları. Çıkış ve giriş AYNI GÜN birlikte gösterilir: eskiden `outflow > 0`
 * ise giriş tamamen gizleniyordu, yani maaş ile kiranın aynı güne düştüğü hücrede
 * yalnız kira görünüyordu (denetim 2026-08-12 §6).
 */
function calendarCellLines(
  totals: ReturnType<typeof dayTotals>,
  formatAmount: (value: number | null | undefined) => string,
): CalendarCellLine[] {
  const lines: CalendarCellLine[] = []

  if (totals.outflow > 0) {
    lines.push({ compact: `−${formatCalendarCellAmount(totals.outflow)}`, full: `−${formatAmount(totals.outflow)}`, tone: 'outflow' })
  }
  if (totals.inflow > 0) {
    lines.push({ compact: `+${formatCalendarCellAmount(totals.inflow)}`, full: `+${formatAmount(totals.inflow)}`, tone: 'inflow' })
  }
  // Kart ödemesi nakit çıkışı DEĞİL; yalnız başka satır yoksa gösterilir ki hücre
  // boş görünmesin.
  if (lines.length === 0 && totals.cardSettled > 0) {
    lines.push({ compact: `K ${formatCalendarCellAmount(totals.cardSettled)}`, full: `Kart ${formatAmount(totals.cardSettled)}`, tone: 'card' })
  }
  // Ödenmiş kalemler soluk bir "✓" satırı olarak kalır; ay sonunda "ne ödedim"
  // takvimden okunur (UX turu B10).
  if (totals.paid > 0) {
    lines.push({ compact: `✓${formatCalendarCellAmount(totals.paid)}`, full: `✓ ${formatAmount(totals.paid)} ödendi`, tone: 'paid' })
  }

  return lines
}

// Sınıflar açık yazılır: `text-x`→`bg-x` dönüşümü Tailwind'in tarayıcısına
// görünmez olduğu için üretimde renk kaybolur.
const CELL_LINE_CLASS: Record<CalendarCellLine['tone'], string> = {
  outflow: 'text-destructive',
  inflow: 'text-success',
  card: 'text-info',
  paid: 'text-ink-muted line-through decoration-ink-muted/60',
}

const CELL_DOT_CLASS: Record<CalendarCellLine['tone'], string> = {
  outflow: 'bg-destructive',
  inflow: 'bg-success',
  card: 'bg-info',
  paid: 'bg-ink-muted',
}

function SummaryStat({ label, value, tone = 'neutral', hint }: { label: string; value: string; tone?: 'neutral' | 'danger' | 'success'; hint?: HelpTooltipContent }) {
  const toneClass = tone === 'danger' ? 'text-destructive' : tone === 'success' ? 'text-success' : 'text-ink'

  return (
    <div className="min-w-0 rounded-xl bg-secondary/65 px-3 py-3 sm:px-4">
      <p className="text-xs font-medium text-ink-muted">{label}{hint ? <HelpTooltip title={label} content={hint} className="-my-1.5" /> : null}</p>
      <p className={cn('finance-value mt-1.5 break-words text-base font-semibold tabular-nums sm:text-xl', toneClass)}>{value}</p>
    </div>
  )
}

function ObligationRow({ item, formatAmount, onPayObligation, showDate = false }: { item: FinanceObligation; formatAmount: (value: number | null | undefined) => string; onPayObligation?: (item: FinanceObligation) => void; showDate?: boolean }) {
  const Icon = OBLIGATION_ICONS[item.kind]
  const { maskText } = useBalancePrivacy()
  const estimated = item.kind === 'payment' && Boolean(item.isEstimate)
  const card = item.settlement === 'credit_card'
  const direction = item.settled || (estimated && item.amount <= 0) ? '' : card ? 'Karta yansır · ' : item.direction === 'inflow' ? 'Giriş ' : 'Çıkış '
  const sign = item.settled || card ? '' : item.direction === 'inflow' ? '+' : '−'
  return (
    <article className="flex min-w-0 flex-col gap-2 border-b border-line px-1 py-3 last:border-b-0 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
      <div className="flex min-w-0 items-start gap-3">
        <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
          <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="min-w-0 break-words text-sm font-semibold text-ink">{maskText(item.title)}</h4>
            <Badge variant={obligationBadgeVariant(item)}>{obligationKindLabel(item)}</Badge>
            {item.settled ? <Badge variant="success">Ödendi</Badge> : null}
            {item.isEstimate && !estimated ? <Badge variant="outline">Tahmini</Badge> : null}
          </div>
          <p className="mt-1 text-xs text-ink-muted">
            {showDate ? <><time dateTime={item.date}>{formatDate(item.date)}</time> · </> : null}{maskText(item.subtitle)}
          </p>
        </div>
      </div>
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 pl-12 sm:justify-end sm:pl-0">
        <span className={cn('finance-value text-sm font-black tabular-nums', item.settled ? 'text-ink-muted line-through' : item.settlement === 'credit_card' ? 'text-info' : item.direction === 'inflow' ? 'text-success' : 'text-destructive')}>
          {direction}{formatPlannedAmount(item.amount, estimated, amount => sign + formatAmount(amount))}
        </span>
        {item.settled ? null : item.action && onPayObligation ? (
          <Button type="button" size="sm" variant="outline" onClick={() => onPayObligation(item)}>
            {obligationActionLabel(item)}
          </Button>
        ) : (
          <Badge variant="secondary">{obligationActionLabel(item)}</Badge>
        )}
      </div>
    </article>
  )
}

export function ObligationsCalendar({ data, loading = false, onPayObligation, onMonthChange }: ObligationsCalendarProps) {
  const { formatAmount, hidden } = useBalancePrivacy()
  const today = dateInputValue(new Date())
  const [visibleMonth, setVisibleMonth] = useState(() => startOfMonth(new Date()))
  const [selectedDate, setSelectedDate] = useState(today)
  const [view, setView] = useState<'agenda' | 'calendar'>(() => {
    try { return localStorage.getItem('denge:payments-view') === 'calendar' ? 'calendar' : 'agenda' } catch { return 'agenda' }
  })
  function chooseView(next: 'agenda' | 'calendar') {
    setView(next)
    try { localStorage.setItem('denge:payments-view', next) } catch { /* Geçici tercih çalışmaya devam eder. */ }
  }
  const selectedDateInMonth = isDateInMonth(selectedDate, visibleMonth) ? selectedDate : dateInputValue(startOfMonth(visibleMonth))
  // includeSettled: ödenmiş kayıtlar hücrede iz bırakır (B10); özet onları saymaz.
  const obligations = useMemo(() => buildFinanceObligationsForMonth(data, visibleMonth, { includeSettled: true }), [data, visibleMonth])
  const groupedByDate = useMemo(() => groupFinanceObligationsByDate(obligations), [obligations])
  // from: günü geçmiş maaş "yattı" sayılır, beklenen girişe tekrar girmez (B11).
  const summary = useMemo(() => summarizeFinanceObligations(obligations, { from: new Date() }), [obligations])
  const cells = useMemo(() => buildCalendarCells(visibleMonth), [visibleMonth])
  const selectedItems = groupedByDate.get(selectedDateInMonth) ?? []
  const agenda = obligations.filter(item => !item.settled && (item.kind !== 'salary' || item.date >= today)).sort((a, b) => a.date.localeCompare(b.date))
  const agendaGroups = ['Vadesi geçen', 'Bugün', 'Önümüzdeki 7 gün', 'Daha sonra'].map(label => ({ label, items: agenda.filter(item => {
    const days = daysUntil(item.date) ?? 0
    return (days < 0 ? 'Vadesi geçen' : days === 0 ? 'Bugün' : days <= 7 ? 'Önümüzdeki 7 gün' : 'Daha sonra') === label
  }) })).filter(group => group.items.length > 0)

  function moveMonth(offset: number) {
    const nextMonth = addCalendarMonths(visibleMonth, offset)
    setVisibleMonth(nextMonth)
    onMonthChange?.(nextMonth)
    setSelectedDate(dateInputValue(startOfMonth(nextMonth)))
  }

  function jumpToToday() {
    const now = new Date()
    setVisibleMonth(startOfMonth(now))
    onMonthChange?.(startOfMonth(now))
    setSelectedDate(dateInputValue(now))
  }

  return (
    <Card variant="elevated" className="overflow-hidden">
      <CardHeader className="gap-4 border-b border-line">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h2 className="text-xl font-semibold tracking-tight text-ink sm:text-2xl">{MONTH_LABEL.format(visibleMonth)}</h2>
          </div>
          <div className="flex items-center gap-1">
            <Button type="button" variant="outline" size="icon-sm" onClick={() => moveMonth(-1)} aria-label="Önceki ay">
              <ChevronLeft />
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={jumpToToday}>
              Bugün
            </Button>
            <Button type="button" variant="outline" size="icon-sm" onClick={() => moveMonth(1)} aria-label="Sonraki ay">
              <ChevronRight />
            </Button>
          </div>
        </div>
        <div className="flex flex-wrap gap-1" role="group" aria-label="Ödeme görünümü">
          <Button type="button" size="sm" variant={view === 'agenda' ? 'secondary' : 'ghost'} onClick={() => chooseView('agenda')} aria-pressed={view === 'agenda'}><ListChecks aria-hidden="true" />Yaklaşanlar</Button>
          <Button type="button" size="sm" variant={view === 'calendar' ? 'secondary' : 'ghost'} onClick={() => chooseView('calendar')} aria-pressed={view === 'calendar'}><CalendarDays aria-hidden="true" />Takvim</Button>
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {loading ? (
          <div className="flex flex-col gap-3">
            <div className="grid grid-cols-2 gap-2">
              {Array.from({ length: 2 }, (_, index) => <Skeleton key={index} className="h-16 rounded-lg" />)}
            </div>
            <Skeleton className="h-[28rem] rounded-lg" />
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-2">
              <SummaryStat label="Kalan ödemeler" value={formatAmount(summary.outflow)} />
              <SummaryStat
                label="Beklenen gelir"
                value={formatAmount(summary.inflow)}
                tone="success"
                hint={summary.receivedSalary > 0 ? { note: `Günü geçen ${formatAmount(summary.receivedSalary)} maaş yattı sayıldı; bu toplama girmez.` } : undefined}
              />
            </div>

            {view === 'agenda' ? (
              <section aria-label="Yaklaşan ödemeler" className="space-y-4">
                {agendaGroups.length === 0 ? (
                  <p className="py-4 text-sm text-ink-muted">Bu ay bekleyen ödeme veya tahsilat yok.</p>
                ) : agendaGroups.map((group) => (
                  <div key={group.label}>
                    <h3 className="border-b border-line pb-2 text-sm font-semibold text-ink">{group.label}</h3>
                    {group.items.map((item) => <ObligationRow key={item.id} item={item} showDate formatAmount={formatAmount} onPayObligation={onPayObligation} />)}
                  </div>
                ))}
              </section>
            ) : <>
            <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-black uppercase text-ink-muted sm:gap-2">
              {WEEK_DAYS.map((day) => <span key={day}>{day}</span>)}
            </div>

            <div className="grid grid-cols-7 gap-1 sm:gap-2">
              {cells.map((cell) => {
                const dayItems = groupedByDate.get(cell.key) ?? []
                const totals = dayTotals(dayItems)
                const cellLines = calendarCellLines(totals, formatAmount)
                const isSelected = cell.key === selectedDateInMonth
                const isToday = cell.key === today
                const hasItems = dayItems.length > 0
                // Ekran okuyucu için hücrenin tam adı: tarih + kayıt sayısı + tutarlar.
                // Eskiden buton yalnız gün numarasını okuyordu (denetim §6).
                const cellLabel = [
                  formatDate(cell.key),
                  hasItems ? `${dayItems.length} kayıt` : 'kayıt yok',
                  ...cellLines.map((line) => line.full),
                ].join(', ')

                return (
                  <button
                    key={cell.key}
                    type="button"
                    onClick={() => setSelectedDate(cell.key)}
                    aria-label={cellLabel}
                    aria-current={isToday ? 'date' : undefined}
                    aria-pressed={isSelected}
                    className={cn(
                      // Sabit yükseklik değil `min-h`: bir gün hem çıkış hem giriş
                      // taşıdığında hücrede iki satır olur ve sabit 84px'e sığmaz.
                      // Izgara satırı yine en uzun hücreye göre hizalanır.
                      'flex min-h-[5.25rem] min-w-0 flex-col rounded-lg border p-0.5 text-left transition sm:min-h-28 sm:p-2',
                      cell.inCurrentMonth ? 'border-line-strong bg-raised hover:border-primary/35 hover:bg-black/[.03] dark:hover:bg-white/[.04]' : 'border-line-strong bg-page opacity-55',
                      isSelected && 'border-primary bg-primary/10 ring-2 ring-primary/15',
                      isToday && !isSelected && 'border-info/50',
                    )}
                  >
                    <span aria-hidden="true" className={cn('text-xs font-black tabular-nums', isToday ? 'text-info' : 'text-ink')}>
                      {cell.date.getDate()}
                    </span>
                    {hasItems ? (
                      <span aria-hidden="true" className="mt-auto flex min-w-0 flex-col gap-0.5">
                        {cellLines.map((line) => (
                          <span
                            key={line.tone}
                            className={cn('text-[9px] font-bold tabular-nums sm:text-xs', CELL_LINE_CLASS[line.tone])}
                          >
                            <span className="sm:hidden">{hidden ? '••••' : line.compact}</span>
                            <span className="hidden sm:inline">{line.full}</span>
                          </span>
                        ))}
                        <span className="mt-0.5 flex items-center gap-1">
                          <span className={cn('size-1.5 rounded-full', CELL_DOT_CLASS[cellLines[0]?.tone ?? 'card'])} />
                          <span className="truncate text-[10px] font-semibold text-ink-muted">
                            <span className="sm:hidden">{dayItems.length}</span>
                            <span className="hidden sm:inline">{dayItems.length} kayıt</span>
                          </span>
                        </span>
                      </span>
                    ) : null}
                  </button>
                )
              })}
            </div>

            <section className="rounded-lg border border-line-strong bg-page p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="finance-label">Seçili gün</p>
                  <h3 className="mt-1 text-base font-black text-ink">{formatDate(selectedDateInMonth)}</h3>
                </div>
                <Badge variant={selectedItems.length > 0 ? 'default' : 'outline'}>{selectedItems.length} kayıt</Badge>
              </div>

              {selectedItems.length === 0 ? (
                <p className="mt-3 rounded-lg border border-dashed border-line-strong bg-raised px-3 py-4 text-sm font-medium text-ink-muted">
                  Bu gün için kayıtlı ödeme veya tahsilat yok.
                </p>
              ) : (
                <div className="mt-3 flex flex-col gap-2">
                  {selectedItems.map(item => <ObligationRow key={item.id} item={item} formatAmount={formatAmount} onPayObligation={onPayObligation} />)}
                </div>
              )}
            </section>
            </>}
            <details className="border-t border-line pt-1"><summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold text-ink-muted">Ayın diğer bilgileri</summary><div className="grid grid-cols-2 gap-2">
              <SummaryStat label="Net etki" value={`${summary.net < 0 ? '−' : ''}${formatAmount(Math.abs(summary.net))}`} tone={summary.net >= 0 ? 'success' : 'danger'} />
              <SummaryStat
                label="Ödeme / tahsilat"
                value={`${summary.payableCount}/${summary.itemCount}`}
                hint={{ note: 'İşlem kaydedilebilen kalemlerin toplam kayıt sayısına oranı. Takvim tutarları kısaltılır (b: bin, m: milyon); tam tutar için günü seç.' }}
              />
            </div></details>
          </>
        )}
      </CardContent>
    </Card>
  )
}
