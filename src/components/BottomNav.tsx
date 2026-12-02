import { MoreHorizontal } from 'lucide-react'
import { NavLink, useLocation } from 'react-router'
import { cn } from '../lib/utils'
import { bottomNavItems, overflowNavItems } from './navigation'
import { useQuickActions } from './QuickActions'

/** Günlük gezinme tek satırdır; yazma eylemleri başlıktaki İşlem düğmesindedir. */
export function BottomNav({ menuOpen, onToggleMenu }: { menuOpen: boolean; onToggleMenu: () => void }) {
  const { pathname } = useLocation()
  const { tucked } = useQuickActions()
  const otherActive = overflowNavItems.some(item => pathname === item.to || pathname.startsWith(`${item.to}/`))
  return (
    <div className={cn('fixed inset-x-0 bottom-0 z-30 border-t border-line-strong bg-raised md:hidden', tucked && 'hidden')}>
      <nav aria-label="Ana gezinme" className="grid grid-cols-5 gap-0.5 px-3 pb-[calc(env(safe-area-inset-bottom)+10px)] pt-1">
        {bottomNavItems.map((item) => (
          <NavLink key={item.to} to={item.to} end={item.to === '/'} className="interaction-press flex min-h-12 min-w-0 flex-col items-center justify-center gap-1 rounded-xl">
            {({ isActive }) => {
              const active = isActive || item.activePaths?.includes(pathname)
              return <>
                <item.icon size={21} strokeWidth={active ? 2.1 : 1.8} className="text-primary" aria-hidden="true" />
                <span className={cn('text-xs leading-4', active ? 'font-semibold text-primary' : 'text-ink-muted')}>{item.label}</span>
              </>
            }}
          </NavLink>
        ))}
        <button type="button" onClick={onToggleMenu} aria-label="Diğer sayfalar" aria-haspopup="dialog" aria-expanded={menuOpen} aria-controls="diger-sayfalar" className="interaction-press flex min-h-12 min-w-0 flex-col items-center justify-center gap-1 rounded-xl">
          <MoreHorizontal size={21} strokeWidth={otherActive ? 2.1 : 1.8} className="text-primary" aria-hidden="true" />
          <span className={cn('text-xs leading-4', otherActive ? 'font-semibold text-primary' : 'text-ink-muted')}>Diğer</span>
        </button>
      </nav>
    </div>
  )
}
