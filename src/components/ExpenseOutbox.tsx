import { useEffect, useState } from 'react'
import { useAuth } from '../auth/useAuth'
import { useOnlineStatus } from '../hooks/useOnlineStatus'
import { useInvalidateFinanceSnapshot } from '../app/useFinanceSnapshot'
import { discardPending, isSending, drainExpenses, outboxChange, readOutbox } from '../utils/expenseOutbox'
import { useToast } from './ui/toast'

export function ExpenseOutbox() {
  const { user } = useAuth()
  const owner = user?.id
  const online = useOnlineStatus()
  const invalidate = useInvalidateFinanceSnapshot()
  const { toast } = useToast()
  const [retry, setRetry] = useState(0)
  const [state, setState] = useState({owner:'', count:0, failed:false})
  useEffect(() => {
    if (!owner) return
    let active = true
    function update() {
      if (!active || !owner) return
      try {
        const count = readOutbox(owner).length
        setState({owner, count, failed:false})
      } catch { /* Storage unavailable: enqueue reports the failure at the form. */ }
    }
    update()
    function changed() {
      update()
      if (online && navigator.onLine && owner && !isSending(owner) && readOutbox(owner).length) setRetry(n => n + 1)
    }
    window.addEventListener(outboxChange, changed)
    async function sync(id: string) {
      if (!online || !readOutbox(id).length) return
      const { sendQueuedExpense } = await import('../data/repositories/cardsRepo')
      const sent = await drainExpenses(id, row => active && navigator.onLine ? sendQueuedExpense(id, row) : Promise.resolve(false))
      if (sent) {
        void invalidate()
        if (active) toast({ type:'success', title:sent + ' bekleyen harcama kaydedildi.' })
      }
      if (active && readOutbox(id).length) setState(old => ({...old, failed:true}))
    }
    void sync(owner).catch(() => { if (active) setState(old => ({...old, failed:true})) })
    return () => { active = false; window.removeEventListener(outboxChange, changed) }
  }, [owner, online, retry, invalidate, toast])
  if (state.owner !== owner || !state.count) return null
  function discard() {
    if (!owner) return
    const first = readOutbox(owner)[0]
    if (first && window.confirm('İlk bekleyen harcama sıradan çıkarılsın mı? Sunucuya ulaşmış olabilir. Yeniden girmeden önce kart hareketlerini kontrol et.')) {
      discardPending(owner, first.sourceEventId)
    }
  }
  return <div role="status" className="fixed inset-x-3 bottom-24 z-50 mx-auto max-w-sm rounded-xl border border-line bg-raised p-3 text-sm shadow-lg">
    {state.count} harcama bekliyor. Sekmeyi kapatma.
    {online && state.failed && <button className="ml-2 underline" onClick={discard}>İlkini sıradan çıkar</button>}
    {online && state.failed && <button className="ml-2 underline" onClick={() => setRetry(n => n+1)}>Yeniden dene</button>}
  </div>
}
