import { useEffect, useRef } from 'react'
import { NavLink, useLocation } from 'react-router'
import { cn } from '../lib/utils'
import type { HubTab } from './navigation'

/**
 * Hub sekme şeridi — Şerit (`4c`). Hap değil, alttan çizgili sekme: aktif olan
 * 2px safir çizgi alır, şeridin kendisi 1px `line-strong` ile içerikten ayrılır.
 * Kahraman rakamın ÜSTÜNDE durur (3. sistem kuralı).
 *
 * İkonlar bilerek çizilmiyor: tasarım sekmeyi metne indiriyor, ikon bu ölçekte
 * gürültü oluyordu. `HubTab.icon` yine de tipte duruyor — alt bar ve rail onu
 * kullanmaya devam ediyor.
 *
 * Mobilde şerit yatay kaydırılır (Plan hub'ında 5 sekme 375px'e sığmaz); aktif
 * sekme rota değişince görüşe kaydırılır.
 */
export function HubNav({ tabs, secondaryTabs = [] }: { tabs: HubTab[]; secondaryTabs?: HubTab[] }) {
  const navRef = useRef<HTMLElement>(null)
  const { pathname } = useLocation()
  const selectedTool = secondaryTabs.find((tab) => pathname === tab.to)

  useEffect(() => {
    const active = navRef.current?.querySelector<HTMLElement>('[aria-current="page"]')
    active?.scrollIntoView({ inline: 'center', block: 'nearest' })
  }, [pathname])

  return (
    <nav
      ref={navRef}
      aria-label="Sayfa bölümleri"
      className="mb-5 flex w-full snap-x items-center gap-[22px] overflow-x-auto border-b border-line-strong [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      {tabs.map((tab) => (
        <NavLink
          key={tab.to}
          to={tab.to}
          state={tab.usageSource ? { usageSource: tab.usageSource } : undefined}
          end={tab.end}
          className={({ isActive }) =>
            cn(
              'inline-flex min-h-11 items-center flex-none snap-start whitespace-nowrap border-b-2 pb-2.5 text-[13.5px] transition-colors duration-[120ms]',
              isActive
                ? 'border-primary font-semibold text-ink'
                : 'border-transparent text-ink-faint hover:text-ink-muted',
            )
          }
        >
          {tab.label}
        </NavLink>
      ))}
      {secondaryTabs.length > 0 ? (
        <details key={pathname} className="min-w-0 flex-1">
          <summary className={cn('min-h-11 cursor-pointer py-2.5 text-[13.5px]', selectedTool ? 'font-semibold text-primary' : 'text-ink-muted')}>
            {selectedTool?.label ?? 'Diğer araçlar'}
          </summary>
          <div className="flex flex-wrap gap-x-4 border-t border-line py-2">
            {secondaryTabs.map((tab) => <NavLink key={tab.to} to={tab.to} state={tab.usageSource ? { usageSource: tab.usageSource } : undefined} end={tab.end}
              className={({ isActive }) => cn('inline-flex min-h-11 items-center whitespace-normal text-sm focus-visible:outline-2 focus-visible:outline-primary', isActive ? 'font-semibold text-primary' : 'text-ink-muted hover:text-ink')}>
              {tab.label}
            </NavLink>)}
          </div>
        </details>
      ) : null}
    </nav>
  )
}
