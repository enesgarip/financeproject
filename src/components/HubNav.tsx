import { v2 } from '../v2/navigation'
import { ChevronDown } from 'lucide-react'
import { NavLink, useLocation } from 'react-router'
import { cn } from '../lib/utils'
import { routeSubtitle, type HubTab } from './navigation'

export function HubNav({ tabs, secondaryTabs = [] }: { tabs: HubTab[]; secondaryTabs?: HubTab[] }) {
  const { pathname } = useLocation()
  const selectedTool = secondaryTabs.find((tab) => pathname === tab.to)

  if (v2) {
    const choices = [...tabs, ...secondaryTabs].filter(tab => tab.to !== pathname)
    return <details className="v-tools" key={pathname}>
      <summary>İlgili sayfalar <ChevronDown size={17} aria-hidden/></summary>
      <nav aria-label="İlgili sayfalar">
        {choices.map(tab => <HubLink key={tab.to} tab={tab} detailed/>)}
      </nav>
    </details>
  }
  return (
    <nav aria-label="Sayfa bölümleri" className="mb-5 flex flex-wrap items-center gap-1 rounded-xl border border-line bg-raised p-1.5 shadow-sm">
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
          <div className="mt-2 grid gap-1 border-t border-line pt-2 sm:grid-cols-3">
            {secondaryTabs.map((tab) => <HubLink key={tab.to} tab={tab} detailed />)}
          </div>
        </details>
      ) : null}
    </nav>
  )
}

function HubLink({ tab, detailed }: { tab: HubTab; detailed?: boolean }) {
  return (
    <NavLink
      to={tab.to}
      state={tab.usageSource ? { usageSource: tab.usageSource } : undefined}
      end={tab.end}
      className={({ isActive }) => cn(
        'inline-flex min-h-11 items-center gap-2 rounded-lg px-2.5 py-2 text-sm font-semibold transition-colors',
        isActive ? 'bg-primary text-primary-foreground' : 'text-ink-muted hover:bg-muted hover:text-ink',
      )}
    >
      <tab.icon size={17} aria-hidden="true" className="shrink-0" />
      <span>{tab.label}{detailed && <span aria-hidden="true" className="mt-1 block text-xs font-normal">{routeSubtitle(tab.to)}</span>}</span>
    </NavLink>
  )
}
