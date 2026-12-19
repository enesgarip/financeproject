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
    <button type="button" aria-label="Ara ve keşfet" title="Ara ve keşfet" aria-haspopup="dialog" onClick={() => { setMounted(true); setOpenAt(location.key) }} className="shell-tool gap-2 lg:border lg:border-line-strong lg:bg-raised lg:px-3">
      <Search size={18} className="shrink-0" aria-hidden="true" /><span className="hidden lg:inline">Ara ve keşfet</span>
    </button>
    {mounted ? <Suspense fallback={<p role="status" className="sr-only">Özellikler yükleniyor…</p>}><FeatureExplorer key={user?.id ?? 'anonymous'} open={openAt === location.key} onClose={() => setOpenAt(null)} /></Suspense> : null}
  </div>
}
