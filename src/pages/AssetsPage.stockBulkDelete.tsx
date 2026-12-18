import { useState } from 'react'
import { SimpleModal } from '../components/SimpleModal'
import { Button } from '../components/ui/button'
import { deleteStockAssets } from '../data/repositories/crudRepo'
import type { Asset } from '../types/database'

type Props = {
  stocks: Asset[]
  onDeleted: () => Promise<void>
  setPageError: (message: string) => void
}

export function StockBulkDelete({ stocks, onDeleted, setPageError }: Props) {
  const [step, setStep] = useState<'closed' | 'select' | 'confirm'>('closed')
  const [ids, setIds] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const selected = stocks.filter(stock => ids.includes(stock.id))
  const all = selected.length === stocks.length
  const confirming = step === 'confirm'

  function close() {
    setStep('closed')
    setIds([])
    setError('')
  }

  async function remove() {
    if (busy || !confirming || !selected.length) return
    setBusy(true)
    setError('')
    try {
      const result = await deleteStockAssets(selected.map(stock => stock.id))
      if (!result.ok) {
        setError(result.error.message)
        return
      }
      close()
      try {
        await onDeleted()
        if (result.data !== selected.length) setPageError(`${result.data} hisse silindi. Kalan kayıtları kontrol et.`)
      } catch {
        setPageError('Silme tamamlandı ancak liste yenilenemedi. Sayfayı yenile.')
      }
    } catch {
      setError('Silme sonucu doğrulanamadı. Listeyi yenileyip kontrol et.')
    } finally {
      setBusy(false)
    }
  }

  if (!stocks.length) return null
  return (
    <>
      <Button variant="outline" onClick={() => setStep('select')}>Hisseleri toplu sil</Button>
      <SimpleModal
        title={confirming ? `${selected.length} hisse silinsin mi?` : 'Silinecek hisseleri seç'}
        open={step !== 'closed'} busy={busy} onClose={close}
        footer={
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="outline" disabled={busy} onClick={close}>Vazgeç</Button>
            {confirming ? (
              <Button variant="destructive" disabled={busy || !selected.length} onClick={() => void remove()}>
                {busy ? 'Siliniyor…' : 'Kalıcı olarak sil'}
              </Button>
            ) : (
              <Button disabled={!selected.length} onClick={() => setStep('confirm')}>Devam et ({selected.length})</Button>
            )}
          </div>
        }
      >
        {confirming ? (
          <div className="space-y-3 text-sm">
            <p>Satış kaydı oluşmaz, banka bakiyen değişmez. Hisse alım satım geçmişin korunur.</p>
            <p>Seçilen varlıklar, değer geçmişleri ve birikim hedefleriyle bağlantıları kalıcı olarak silinir. Bu işlem geri alınamaz.</p>
            {error && <p role="alert" className="text-destructive">{error}</p>}
            <Button variant="outline" disabled={busy} onClick={() => { setError(''); setStep('select') }}>Seçimi değiştir</Button>
          </div>
        ) : (
          <Button variant="outline" onClick={() => setIds(all ? [] : stocks.map(stock => stock.id))}>
            {all ? 'Seçimi temizle' : `Tümünü seç (${stocks.length})`}
          </Button>
        )}
        <ul className="mt-3 divide-y divide-line">
          {(confirming ? selected : stocks).map(stock => (
            <li key={stock.id}>
              <label className="flex min-h-11 items-center gap-3 text-sm">
                {!confirming && <input type="checkbox" className="size-5 accent-primary" checked={ids.includes(stock.id)}
                  onChange={() => setIds(current => current.includes(stock.id)
                    ? current.filter(id => id !== stock.id) : [...current, stock.id])} />}
                {stock.name}{stock.symbol && stock.symbol !== stock.name ? ` · ${stock.symbol}` : ''}
              </label>
            </li>
          ))}
        </ul>
      </SimpleModal>
    </>
  )
}
