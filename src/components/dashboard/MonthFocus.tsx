import { CalendarDays, History, LayoutGrid, ReceiptText } from 'lucide-react'
import { Link } from 'react-router'

const views = [
  { id: '', label: 'Tümü', icon: LayoutGrid },
  { id: 'faturalar', label: 'Faturalar', icon: ReceiptText },
  { id: 'nakit', label: 'Nakit akışı', icon: CalendarDays },
  { id: 'gecmis', label: 'Geçmiş', icon: History },
]

export function MonthFocus({ month, view, params }: { month: string; view: string; params: URLSearchParams }) {
  return <nav aria-label="Özet görünümü" className="month-focus rounded-2xl p-4 sm:p-6">
    <h2 className="mb-4 font-display text-xl font-bold tracking-tight sm:text-2xl">{month}</h2>
    <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
      {views.map(({ id, label, icon: Icon }) => {
        const next = new URLSearchParams(params)
        if (id) next.set('odak', id)
        else next.delete('odak')
        return <Link key={id} to={{ pathname: '/', search: next.toString() }}
          aria-current={view === id ? 'page' : undefined}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#262250]/85 px-2 text-sm font-semibold ring-1 ring-white/25 hover:bg-[#413b82] aria-[current=page]:bg-white aria-[current=page]:text-[#29254d] sm:px-4">
          <Icon size={16} aria-hidden="true" />{label}
        </Link>
      })}
    </div>
  </nav>
}
