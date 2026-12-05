import { MoreHorizontal, type LucideIcon } from 'lucide-react'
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
    <div className={cn('fixed inset-x-0 bottom-0 z-30 border-t border-line bg-raised md:hidden', tucked && 'hidden')}>
      <nav aria-label="Ana gezinme" className="grid grid-cols-5 gap-0.5 px-1.5 pb-[calc(env(safe-area-inset-bottom)+6px)] pt-1.5">
        {bottomNavItems.map((item) => (
          <NavLink key={item.to} to={item.to} end={item.to === '/'} className={bottomItemClass}>
            {({ isActive }) => <BottomItem icon={item.icon} label={item.label} active={isActive} />}
          </NavLink>
        ))}
        <button type="button" onClick={onToggleMenu} aria-label="Diğer sayfalar" aria-haspopup="dialog" aria-expanded={menuOpen} aria-controls={menuOpen ? 'diger-sayfalar' : undefined} className={bottomItemClass}>
          <BottomItem icon={MoreHorizontal} label="Diğer" active={otherActive || menuOpen} />
        </button>
      </nav>
    </div>
  )
}

const bottomItemClass = 'interaction-press flex min-h-12 min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg'

function BottomItem({ icon: Icon, label, active }: { icon: LucideIcon; label: string; active: boolean }) {
  return <>
    <span className={cn('grid h-7 w-11 place-items-center rounded-full', active ? 'bg-accent text-primary' : 'text-ink-muted')}>
      <Icon size={19} strokeWidth={active ? 2.1 : 1.8} aria-hidden="true" />
    </span>
    <span className={cn('text-[11px] leading-4', active ? 'font-bold text-primary' : 'font-medium text-ink-muted')}>{label}</span>
  </>
}
