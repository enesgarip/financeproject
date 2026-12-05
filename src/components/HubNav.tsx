import { ChevronDown } from 'lucide-react'
import { NavLink, useLocation } from 'react-router'
import { cn } from '../lib/utils'
import type { HubTab } from './navigation'

export function HubNav({ tabs, secondaryTabs = [] }: { tabs: HubTab[]; secondaryTabs?: HubTab[] }) {
  const { pathname } = useLocation()
  const selectedTool = secondaryTabs.find((tab) => pathname === tab.to)

  return (
    <nav aria-label="Sayfa bölümleri" className="mb-5 flex flex-wrap items-center gap-1 border-b border-line pb-2">
      {tabs.map((tab) => <HubLink key={tab.to} tab={tab} />)}
      {secondaryTabs.length > 0 ? (
        <details key={pathname} className="group min-w-0 open:basis-full">
          <summary className={cn(
            'flex min-h-11 cursor-pointer list-none items-center gap-1.5 rounded-lg px-3 text-sm font-semibold hover:bg-muted [&::-webkit-details-marker]:hidden',
            selectedTool ? 'bg-accent text-primary' : 'text-ink-muted hover:text-ink',
          )}>
            {selectedTool?.label ?? 'Diğer araçlar'}
            <ChevronDown size={15} className="shrink-0 group-open:rotate-180" aria-hidden="true" />
          </summary>
          <div className="mt-1 flex flex-wrap gap-1 rounded-xl bg-raised p-1">
            {secondaryTabs.map((tab) => <HubLink key={tab.to} tab={tab} />)}
          </div>
        </details>
      ) : null}
    </nav>
  )
}

function HubLink({ tab }: { tab: HubTab }) {
  return (
    <NavLink
      to={tab.to}
      state={tab.usageSource ? { usageSource: tab.usageSource } : undefined}
      end={tab.end}
      className={({ isActive }) => cn(
        'inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold transition-colors',
        isActive ? 'bg-accent text-primary' : 'text-ink-muted hover:bg-muted hover:text-ink',
      )}
    >
      {tab.label}
    </NavLink>
  )
}
