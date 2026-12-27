import { CrudPage, type FormField } from '../components/CrudPage'
import { useBalancePrivacy } from '../hooks/useBalancePrivacy'
import { Delta, HeroNumber, TrendBars } from '../components/serit'
import type { SalaryHistory } from '../types/database'
import { formatDate } from '../utils/date'
import { parseNumberStrict } from '../utils/formatCurrency'
import { getSalaryTrend } from '../utils/financeSummary'
import { useInvalidateFinanceSnapshot } from '../app/useFinanceSnapshot'

const salaryFields: FormField[] = [
  { name: 'title', label: 'Başlık', type: 'text', required: true },
  { name: 'amount', label: 'Net maaş', type: 'money', required: true, hint: () => 'Örnek 50.000,00 TL' },
  { name: 'effective_date', label: 'Geçerli olduğu tarih', type: 'date', required: true },
  { name: 'note', label: 'Not', type: 'textarea' },
]

function SalaryOverview({ rows }: { rows: SalaryHistory[] }) {
  if (rows.length === 0) return null

  const { current, previous, difference, percentage } = getSalaryTrend(rows)
  if (!current) return null
  // Grafik son altı kaydı kronolojik gösterir.
  const trend = [...rows]
    .sort((a, b) => a.effective_date.localeCompare(b.effective_date))
    .slice(-6)
    .map((row) => row.amount)

  return (
    <section aria-label="Güncel maaş" className="rounded-2xl border border-line bg-raised p-4 sm:p-6">
      <HeroNumber label="Güncel maaş" value={current.amount} description={`${formatDate(current.effective_date)} tarihinden itibaren`} />

      {previous ? (
        <Delta value={difference} percent={percentage} suffix="önceki kayda göre" />
      ) : (
        <p className="mt-2.5 text-[13px] text-ink-muted">
          İlk maaş kaydı. Bir sonraki kayıttan sonra değişimi görebilirsin.
        </p>
      )}

      {trend.length >= 2 ? (
        <details className="mt-4 border-t border-line">
          <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold text-primary">Maaş değişim grafiği</summary>
          <TrendBars values={trend} label={`Son ${trend.length} maaş kaydının trendi`} />
        </details>
      ) : null}
    </section>
  )
}

export function SalaryPage() {
  const invalidateSnapshot = useInvalidateFinanceSnapshot()
  const { formatAmount, maskText } = useBalancePrivacy()
  return (
    <CrudPage
      table="salary_history"
      afterSave={() => invalidateSnapshot()}
      afterDelete={() => invalidateSnapshot()}
      pageTitle="Maaş geçmişi"
      pageDescription="Nakit akışı tahminleri güncel maaşı kullanır."
      addLabel="Maaş ekle"
      fields={salaryFields}
      emptyTitle="Henüz maaş kaydı yok"
      emptyDescription="İlk net maaş kaydını ve geçerlilik tarihini ekle."
      orderBy="effective_date"
      orderAscending={false}
      renderBeforeList={({ loading, rows }) => (!loading ? <SalaryOverview rows={rows as SalaryHistory[]} /> : null)}
      getInitialValues={(row?: SalaryHistory) => ({
        title: row?.title ?? 'Maaş',
        amount: row?.amount ?? '',
        effective_date: row?.effective_date ?? new Date().toLocaleDateString('sv-SE'),
        note: row?.note ?? '',
      })}
      mapForm={(formData, userId) => ({
        user_id: userId,
        title: String(formData.get('title') ?? '').trim() || 'Maaş',
        amount: parseNumberStrict(formData.get('amount')),
        effective_date: String(formData.get('effective_date') ?? ''),
        note: String(formData.get('note') ?? '') || null,
      })}
      renderTitle={(row) => row.title}
      renderSubtitle={(row) => formatDate(row.effective_date)}
      renderDetails={(row) => [`Net maaş: ${formatAmount(row.amount)}`]}
      listGridClassName="flex flex-col"
      renderCard={(row, { menu }) => <article className="flex flex-wrap items-center justify-between gap-3 border-b border-line py-3"><div className="min-w-0"><h2 className="break-words text-sm font-semibold">{row.title}</h2><p className="text-xs text-ink-muted">{formatDate(row.effective_date)}</p>{row.note ? <p className="break-words text-xs text-ink-muted">{maskText(row.note)}</p> : null}</div><div className="flex items-center gap-3"><span className="serit-num font-semibold">{formatAmount(row.amount)}</span>{menu}</div></article>}
      getCardClassName={() => 'border-success/20 bg-success/5 dark:bg-success/8'}
      getDetailClassName={() => 'bg-page'}
    />
  )
}
