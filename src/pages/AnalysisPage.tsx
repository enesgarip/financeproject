import { Link, useLocation } from 'react-router'
import { useFinanceSnapshot } from '../app/useFinanceSnapshot'
import { QueryError } from '../components/ui/query-error'
import { SkeletonCard, SkeletonHero } from '../components/ui/skeleton'
import { ForwardForecast, NetWorthTrend } from './AnalysisPage.trends'
import { MonthlyReport } from './AnalysisPage.reports'
import { CategorySpendingChart } from './AnalysisPage.wealth'
import {
  MonthCloseAssistant,
  SchemaMigrationNotice,
  SubscriptionsPanel,
} from './AnalysisPage.panels'
import { useAnalysisPageData } from './AnalysisPage.data'
import { AnalysisHero } from './AnalysisPage.hero'
import { FeatureSection } from '../components/FeatureSection'

/**
 * Yüklenirken paneller BOŞ VERİYLE çizilmez. Eskiden yükleme göstergesi sayfanın
 * en altındaydı ve panellerin hepsi `emptyAnalysisData` ile render ediliyordu:
 * "Maaş eklenmedi" gibi yanlış durumlar bir an parlıyordu (denetim 2026-08-12 §6).
 * Dashboard'ın skeleton yaklaşımının aynısı.
 */
function AnalysisSkeleton() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      aria-label="Analiz verileri yükleniyor"
      className="grid gap-5 xl:grid-cols-12"
    >
      <span className="sr-only">Analiz verileri yükleniyor</span>
      <div className="xl:col-span-7">
        <SkeletonHero />
      </div>
      <div className="xl:col-span-5">
        <SkeletonCard lines={4} />
      </div>
      <div className="xl:col-span-6">
        <SkeletonCard lines={4} />
      </div>
      <div className="xl:col-span-6">
        <SkeletonCard lines={6} />
      </div>
    </div>
  )
}

const views = [
  ['', 'Genel bakış'],
  ['#kategori-analizi', 'Harcamalar'],
  ['#abonelikler', 'Abonelikler'],
  ['#ay-kapanisi', 'Ay kapanışı'],
] as const

export function AnalysisPage() {
  const { hash } = useLocation()
  const active = views.find(([target]) => target === hash)?.[0] ?? ''
  const { data, goalsIncomplete, error, loading, missingTables, ratesSnapshot, snapshots, auxiliaryError, retryAuxiliary, auxiliaryLoading } = useAnalysisPageData()
  // Aynı TanStack sorgusu (paylaşılan cache) — yalnız "Tekrar dene" için gerekiyor.
  const snapshotQuery = useFinanceSnapshot()

  if (loading) return <AnalysisSkeleton />

  if (error) {
    return (
      <QueryError
        title="Analiz verileri yüklenemedi"
        message={error}
        onRetry={() => void snapshotQuery.refetch()}
        retrying={snapshotQuery.isFetching}
      />
    )
  }

  return (
    <section className="space-y-6">
      {goalsIncomplete ? <p role="alert" className="text-sm text-ink-muted">Bazı hedef kaynakları veya güncel fiyatları doğrulanamadı; hedef tutarlarını eksik veriyle değerlendirmeyin.</p> : null}
      {auxiliaryError ? <QueryError title="Geçmiş veriler yüklenemedi" message="Trend ve fiyat karşılaştırmaları şu an doğrulanamıyor." onRetry={() => void retryAuxiliary()} /> : null}
      <nav aria-label="Analiz konusu" className="flex flex-wrap gap-2">
        {views.map(([target, label]) => <Link key={label} to={`/analiz${target}`}
          aria-current={active === target ? 'page' : undefined}
          className="inline-flex min-h-11 items-center rounded-lg border border-line bg-raised px-3 text-sm font-semibold text-ink-muted hover:border-primary aria-[current=page]:border-primary aria-[current=page]:bg-accent aria-[current=page]:text-primary">{label}</Link>)}
      </nav>
      <SchemaMigrationNotice missingTables={missingTables} />
      {!active && <div className="grid items-start gap-5 lg:grid-cols-12 [&>*]:min-w-0">
        <FeatureSection id="aylik-rapor" className="lg:col-span-12 xl:col-span-7">
          <MonthlyReport data={data} snapshots={auxiliaryError || auxiliaryLoading ? undefined : snapshots} />
        </FeatureSection>
        <AnalysisHero data={data} snapshots={snapshots} historyStatus={auxiliaryError ? 'error' : auxiliaryLoading ? 'loading' : 'ready'} />
        {!auxiliaryError && !auxiliaryLoading ? <NetWorthTrend snapshots={snapshots} ratesSnapshot={ratesSnapshot} /> : null}
        <ForwardForecast data={data} />
      </div>}
      {active === '#ay-kapanisi' && <FeatureSection id="ay-kapanisi"><MonthCloseAssistant data={data} missingTables={missingTables} /></FeatureSection>}
      {active === '#kategori-analizi' && <FeatureSection id="kategori-analizi"><CategorySpendingChart data={data} /></FeatureSection>}
      {active === '#abonelikler' && <FeatureSection id="abonelikler"><SubscriptionsPanel data={data} /></FeatureSection>}
    </section>
  )
}
