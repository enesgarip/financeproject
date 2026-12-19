import {
  CreditCard as CreditCardIcon,
  WalletCards,
} from 'lucide-react'
import { useEffect, useRef } from 'react'
import { cutDueCardStatements } from '../data/repositories/cardsRepo'
import type { Card, CardStatementArchive } from '../types/database'
import { cn } from '../lib/utils'
import { isMissingSupabaseCapabilityError, missingSupabaseCapabilityMessage } from '../utils/supabaseErrors'
import { shouldRunStatementCut } from './CardsPage.helpers'


export type CardSection = 'ozet' | 'kartlar' | 'hesaplar' | 'islemler' | 'ekstreler'

const cardSections = [
  { id: 'hesaplar', label: 'Hesaplar ve nakit', icon: WalletCards },
  { id: 'kartlar', label: 'Kredi kartları', icon: CreditCardIcon },
] as const

export function CardSectionNav({ section, onSelect, counts }: {
  section: CardSection
  onSelect: (next: CardSection) => void
  counts: Partial<Record<CardSection, number>>
}) {
  return (
    <nav className="grid grid-cols-2 gap-1 rounded-xl border border-line bg-raised p-1.5 shadow-sm" aria-label="Hesap veya kart seçimi">
      {cardSections.map((item) => (
        <button key={item.id} type="button" onClick={() => onSelect(item.id)} aria-pressed={section === item.id}
          className={cn('min-h-11 rounded-lg border px-3 py-2.5 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary', section === item.id ? 'border-primary bg-primary text-primary-foreground' : 'border-transparent text-ink-muted hover:bg-muted')}>
          <span className="flex items-center justify-between gap-2 text-[13px] font-semibold leading-snug sm:text-sm"><span className="flex min-w-0 items-center gap-2"><item.icon size={17} className="hidden shrink-0 sm:block" aria-hidden="true" /><span>{item.label}</span></span><span className="shrink-0 rounded-md bg-primary/8 px-1.5 py-0.5 text-xs">{counts[item.id] ?? 0}</span></span>
          <span aria-hidden="true" className="mt-1 hidden text-xs sm:block">{item.id === 'hesaplar' ? 'Bakiye, gelir ve transferler' : 'Borç, ekstre ve provizyonlar'}</span>
        </button>
      ))}
    </nav>
  )
}

export function DueStatementAutomation({
  rows,
  statements,
  statementsLoading,
  reload,
  loadStatements,
  setError,
}: {
  rows: Card[]
  statements: CardStatementArchive[]
  statementsLoading: boolean
  reload: () => Promise<void>
  loadStatements: () => Promise<void>
  setError: (message: string) => void
}) {
  const activeRunKeyRef = useRef<string | null>(null)
  const completedRunKeyRef = useRef<string | null>(null)

  useEffect(() => {
    if (statementsLoading) return
    const dueCards = rows.filter((card) => shouldRunStatementCut(card, statements))
    if (dueCards.length === 0) {
      if (!activeRunKeyRef.current) completedRunKeyRef.current = null
      return
    }

    const runKey = dueCards
      .map((card) => `${card.id}:${card.current_period_spending}:${card.statement_day ?? ''}:${card.due_day ?? ''}`)
      .sort()
      .join('|')
    if (activeRunKeyRef.current === runKey || completedRunKeyRef.current === runKey) return

    activeRunKeyRef.current = runKey

    let cancelled = false

    async function runDueStatementCut() {
      // BAŞARIDA damgala, hatada damgalama: `finally` içinde damgalanınca geçici
      // bir ağ/RPC hatası dönemi "tamamlandı" sayıyor ve ekstre kesimi o oturum
      // boyunca bir daha denenmiyordu. Kullanıcıya görünen hata korunur.
      let succeeded = false
      try {
        const cutResult = await cutDueCardStatements()

        if (!cutResult.ok) {
          setError(
            isMissingSupabaseCapabilityError(cutResult.error)
              ? missingSupabaseCapabilityMessage('Ekstre kesimi altyapısı', cutResult.error)
              : cutResult.error.message ?? 'Ekstre kesimi başarısız.',
          )
          return
        }

        succeeded = true
        if (!cancelled && cutResult.data > 0) {
          await Promise.all([reload(), loadStatements()])
        }
      } finally {
        if (activeRunKeyRef.current === runKey) {
          activeRunKeyRef.current = null
          if (succeeded) completedRunKeyRef.current = runKey
        }
      }
    }

    void runDueStatementCut()

    return () => {
      cancelled = true
    }
  }, [loadStatements, reload, rows, setError, statements, statementsLoading])

  return null
}
