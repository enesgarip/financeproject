import { Suspense, useState } from 'react'
import { useLocation } from 'react-router'
import { Search } from 'lucide-react'
import { useAuth } from '../auth/useAuth'
import { lazyWithReload } from '../lib/lazyWithReload'

const FeatureExplorer = lazyWithReload(() => import('./FeatureExplorer').then(module => ({ default: module.FeatureExplorer })))

/** Dizin ilk açılışta yüklenir; gezinme boyunca favori/arama durumu korunur. */
export function FeatureExplorerLauncher() {
  const location = useLocation()
  const { user } = useAuth()
  const [mounted, setMounted] = useState(false)
  const [openAt, setOpenAt] = useState<string | null>(null)
  return <div className="relative">
    <button type="button" aria-label="Ara ve keşfet" title="Ara ve keşfet" aria-haspopup="dialog" onClick={() => { setMounted(true); setOpenAt(location.key) }} className="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-lg border border-line-strong px-2.5 text-sm font-semibold text-ink-muted hover:border-primary/50 focus-visible:outline-2 focus-visible:outline-primary">
      <Search size={18} className="shrink-0 text-primary" aria-hidden="true" /><span className="hidden lg:inline">Ara</span>
    </button>
    {mounted ? <Suspense fallback={<p role="status" className="sr-only">Özellikler yükleniyor…</p>}><FeatureExplorer key={user?.id ?? 'anonymous'} open={openAt === location.key} onClose={() => setOpenAt(null)} /></Suspense> : null}
  </div>
}
