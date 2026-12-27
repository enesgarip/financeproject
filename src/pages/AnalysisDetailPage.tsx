import { v2 } from '../v2/enabled'
import { ChevronDown } from 'lucide-react'
import { useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import { FeatureSection } from '../components/FeatureSection'
import { useFinanceSnapshot } from '../app/useFinanceSnapshot'
import { QueryError } from '../components/ui/query-error'
import { SkeletonCard } from '../components/ui/skeleton'
import { InflationShieldPanel, ZakatPanel } from './AnalysisPage.wealth'
import { SearchExport, YearEndReport } from './AnalysisPage.reports'
import { ActivityFeedPanel } from './AnalysisPage.activity'
import { useAnalysisPageData } from './AnalysisPage.data'
import { CreditScorePanel } from '../components/finance/CreditScorePanel'

/**
 * Yılda bir bakılan paneller (zekât, yıl sonu özeti) katlanır durur: sayfayı
 * her açılışta uzatmasınlar ama silinmesinler de.
 */
function CollapsibleSection({ id, label, description, children, defaultOpen = false }: { id: string; label: string; description: string; children: React.ReactNode; defaultOpen?: boolean }) {
  const location = useLocation()
  const [expanded, setExpanded] = useState(defaultOpen)
  const [dismissedRequest, setDismissedRequest] = useState<string | null>(null)
  const open = expanded || (location.hash === `#${id}` && dismissedRequest !== location.key)

  return (
    <FeatureSection id={id} className="lg:col-span-12">
      <button
        type="button"
        onClick={() => { setExpanded(!open); if (open) setDismissedRequest(location.key) }}
        aria-expanded={open}
        aria-controls={`${id}-icerik`}
        aria-label={label}
        className="flex min-h-11 w-full items-center justify-between gap-3 rounded-xl border border-line-strong bg-raised px-4 py-3 text-left transition hover:border-primary/30 hover:bg-primary/5"
      >
        <span>
          <span className="block text-sm font-bold text-ink">{label}</span>
          <span className="mt-0.5 block text-sm text-ink-muted">{description}</span>
        </span>
        <ChevronDown size={18} aria-hidden="true" className={`shrink-0 text-ink-muted transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      <div id={`${id}-icerik`} hidden={!open}>
        {open ? <div className="mt-3 grid min-w-0 gap-5 lg:grid-cols-12">{children}</div> : null}
      </div>
    </FeatureSection>
  )
}

export function AnalysisDetailPage() {
  const { hash } = useLocation()
  const [params] = useSearchParams()
  const { data, error, loading, ratesSnapshot, searchItems, snapshots } = useAnalysisPageData()
  const snapshotQuery = useFinanceSnapshot()

  // Boş veriyle çizmek yerine skeleton (bkz. AnalysisPage'deki aynı gerekçe).
  if (loading) {
    return (
      <div
        role="status"
        aria-live="polite"
        aria-busy="true"
        aria-label="Detay verileri yükleniyor"
        className="grid min-w-0 gap-5 lg:grid-cols-12"
      >
        <span className="sr-only">Detay verileri yükleniyor</span>
        <div className="lg:col-span-6"><SkeletonCard lines={4} /></div>
        <div className="lg:col-span-6"><SkeletonCard lines={4} /></div>
        <div className="lg:col-span-12"><SkeletonCard lines={6} /></div>
      </div>
    )
  }

  const timeline = v2 && !hash && !params.has('new')
  if (error && !(timeline && snapshotQuery.data)) {
    return (
      <QueryError
        title="Detay verileri yüklenemedi"
        message={error}
        onRetry={() => void snapshotQuery.refetch()}
        retrying={snapshotQuery.isFetching}
      />
    )
  }

  return (
    <section className="min-w-0 space-y-5">
      {error && <QueryError title="İşlem geçmişi yenilenemedi" message="Son alınan kayıtlar gösteriliyor."
        onRetry={() => void snapshotQuery.refetch()} retrying={snapshotQuery.isFetching} />}
      {(!v2 || timeline) && <ActivityFeedPanel data={data} refreshHistory={snapshotQuery.refetch} refreshingHistory={snapshotQuery.isFetching} />}
      {v2 && <div className="v-options">
        <Link to="/analiz">Analiz →</Link><Link to="/odemeler/baglamlar">Gider grupları →</Link>
        <Link to="/kartlar?tracking=1">İadeler →</Link>
      </div>}
      {v2 && !hash && !params.has('new') ? <Link to="/analiz/detay#raporlar" className="inline-flex min-h-11 items-center font-semibold text-primary">Raporlar ve araçlar →</Link> : <>
      <Link to="/borclar/kisiler" className="inline-flex min-h-11 items-center text-sm font-semibold text-primary">Kişi bakiyelerine git →</Link>
      <div className="grid min-w-0 gap-2 lg:grid-cols-12 [&>*]:min-w-0">
        <h2 id="raporlar" className="text-base font-semibold lg:col-span-12">Raporlar ve araçlar</h2>
        <CollapsibleSection id="kayit-arama" label="Genel arama ve dışa aktarım" description="Finans kayıtlarını ara ve CSV olarak indir."><SearchExport items={searchItems} /></CollapsibleSection>
        <CollapsibleSection id="kredi-notu" label="Kredi notum" description="Kredi notu kayıtlarını takip et." defaultOpen={params.get('new') === '1'}><CreditScorePanel /></CollapsibleSection>
        <CollapsibleSection id="enflasyon" label="Varlık dağılımı ve enflasyon" description="Varlıklarının enflasyon karşısındaki durumuna bak."><InflationShieldPanel data={data} /></CollapsibleSection>

        <CollapsibleSection id="yil-sonu" label="Yıl sonu özeti" description="Yıllık harcama ve birikim raporu.">
          <YearEndReport data={data} snapshots={snapshots} />
        </CollapsibleSection>

        <CollapsibleSection id="zekat" label="Zekât hesaplayıcı" description="Varlıklarına göre zekât tutarını hesapla.">
          <ZakatPanel data={data} ratesSnapshot={ratesSnapshot} />
        </CollapsibleSection>
      </div>
      </>}
    </section>
  )
}
